#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

PROJECT=my-project-id
REGION=europe-west1
ACCOUNT=you@example.com
TOPIC=billing-alerts
FUNCTION=stop-billing
SERVICE_ACCOUNT=billing-kill-switch@$PROJECT.iam.gserviceaccount.com
BUDGET=billingAccounts/000000-000000-000000/budgets/00000000-0000-0000-0000-000000000000

echo "Checking the gcloud account"
if [ "$(gcloud auth list --filter=status:ACTIVE --format='value(account)')" != "$ACCOUNT" ]; then
  gcloud auth login "$ACCOUNT"
fi
gcloud config set project "$PROJECT" --quiet >/dev/null

echo "Enabling the APIs"
gcloud services enable \
  cloudbilling.googleapis.com \
  cloudfunctions.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com \
  eventarc.googleapis.com \
  pubsub.googleapis.com \
  artifactregistry.googleapis.com \
  --project "$PROJECT"

echo "Creating the Pub/Sub topic"
gcloud pubsub topics describe "$TOPIC" --project "$PROJECT" >/dev/null 2>&1 ||
  gcloud pubsub topics create "$TOPIC" --project "$PROJECT"

echo "Creating the service account"
gcloud iam service-accounts describe "$SERVICE_ACCOUNT" --project "$PROJECT" >/dev/null 2>&1 ||
  gcloud iam service-accounts create billing-kill-switch \
    --display-name "Billing kill switch" --project "$PROJECT"

echo "Granting the billing project manager role"
# The narrowest role that can detach a billing account from a project.
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member "serviceAccount:$SERVICE_ACCOUNT" \
  --role roles/billing.projectManager \
  --condition None --quiet >/dev/null

echo "Granting the roles the Pub/Sub trigger needs"
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
for ROLE in roles/run.invoker roles/eventarc.eventReceiver; do
  gcloud projects add-iam-policy-binding "$PROJECT" \
    --member "serviceAccount:$SERVICE_ACCOUNT" \
    --role "$ROLE" \
    --condition None --quiet >/dev/null
done
# Pub/Sub mints the identity token the trigger calls the function with.
gcloud projects add-iam-policy-binding "$PROJECT" \
  --member "serviceAccount:service-$PROJECT_NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com" \
  --role roles/iam.serviceAccountTokenCreator \
  --condition None --quiet >/dev/null

echo "Deploying the function"
gcloud functions deploy "$FUNCTION" \
  --gen2 \
  --project "$PROJECT" \
  --region "$REGION" \
  --runtime nodejs20 \
  --source scripts/billing-kill-switch \
  --entry-point stopBilling \
  --trigger-topic "$TOPIC" \
  --service-account "$SERVICE_ACCOUNT" \
  --max-instances 1 \
  --memory 256Mi \
  --no-allow-unauthenticated

echo "Pointing the budget at the topic"
gcloud billing budgets update "$BUDGET" \
  --notifications-rule-pubsub-topic "projects/$PROJECT/topics/$TOPIC"

echo "Done. Spending over the budget now detaches billing from $PROJECT."
