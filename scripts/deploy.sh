#!/usr/bin/env bash
# Puts a released image on Cloud Run, points Firebase Hosting at it and closes Firestore to browsers. Nothing is
# built here, and only firebase.json, hosting/ and firestore.rules are uploaded.
# Usage: scripts/deploy.sh [version], by default the version in package.json.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=${1:-$(node -p 'require("./package.json").version')}
IMAGE=ghcr.io/luminoso/dance-library:$VERSION

if [ -f scripts/deploy.env ]; then
  set -a; . scripts/deploy.env; set +a
fi
MISSING=
for VAR in GCP_PROJECT GCP_REGION GCP_ACCOUNT RUN_SERVICE CLIENT_URL \
  FIREBASE_API_KEY FIREBASE_AUTH_DOMAIN FIREBASE_APP_ID; do
  [ -n "${!VAR:-}" ] || MISSING="$MISSING $VAR"
done
if [ -n "$MISSING" ]; then
  echo "Missing:$MISSING. Set them in scripts/deploy.env (copy scripts/deploy.env.example) or in the environment."
  exit 1
fi
CLIENT_URL=${CLIENT_URL%/}

echo "Checking what the site does with a missing script"
# Before 0.8.1 Hosting answered it with the home page, and browsers kept that for a year. A script they ask for while
# the new version goes out would then stay broken for them. A site that was never deployed answers 404.
ANSWER=$(curl -sS -o /dev/null --max-time 30 -w '%{http_code} %{content_type}' \
  "$CLIENT_URL/assets/deploy-check-$(date +%s).js") ||
  { echo "Cannot reach $CLIENT_URL. Nothing was deployed."; exit 1; }
case "$ANSWER" in
  404\ *) ;;
  2??\ text/html*)
    echo "The site still has the Hosting settings from before 0.8.1: it answers a missing script with the home page."
    echo "Deploy 0.8.1 in full first, with the scripts/deploy.sh that came with it, then run this again."
    echo "Nothing was deployed."
    exit 1 ;;
  5??\ *) echo "The site answers $ANSWER. Deploying anyway." ;;
  *) echo "Expected a 404 from the site, got: $ANSWER. Nothing was deployed."; exit 1 ;;
esac

echo "Checking the gcloud account"
if [ "$(gcloud auth list --filter=status:ACTIVE --format='value(account)')" != "$GCP_ACCOUNT" ]; then
  gcloud auth login "$GCP_ACCOUNT"
fi

FIREBASE=(npx --yes firebase-tools@16.0.1)
echo "Checking the Firebase login"
if ! "${FIREBASE[@]}" projects:list >/dev/null 2>&1; then
  # A stale cached session makes plain login a no-op, so force a re-auth.
  "${FIREBASE[@]}" login --reauth
fi

# ^|^ makes | the separator, because an address may hold a comma. An optional setting that deploy.env leaves out keeps
# the value it has on the service; one that is there but empty is cleared.
SETTINGS="^|^FIREBASE_PROJECT_ID=$GCP_PROJECT"
for VAR in CLIENT_URL FIREBASE_API_KEY FIREBASE_AUTH_DOMAIN FIREBASE_APP_ID CONTACT_EMAIL OG_IMAGE ADMIN_EMAIL; do
  [ -z "${!VAR+set}" ] || SETTINGS="$SETTINGS|$VAR=${!VAR}"
done

echo "Deploying $IMAGE to Cloud Run"
# --set-env-vars would drop what somebody set on the service by hand.
# One instance: each keeps its own copy of the videos (docs/adr/0002).
gcloud run deploy "$RUN_SERVICE" \
  --image "$IMAGE" \
  --region "$GCP_REGION" \
  --project "$GCP_PROJECT" \
  --max-instances 1 \
  --update-env-vars "$SETTINGS"

echo "Checking the service"
SERVICE_URL=$(gcloud run services describe "$RUN_SERVICE" \
  --region "$GCP_REGION" --project "$GCP_PROJECT" --format='value(status.url)')
curl -fsS --max-time 60 "$SERVICE_URL/health" >/dev/null
RUNNING=$(curl -fsS --max-time 60 "$SERVICE_URL/api/config" |
  node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).version')
# A release candidate, such as 0.9.0-rc.1, says the version it leads to.
if [ "$RUNNING" != "${VERSION%%-*}" ]; then
  echo "The service runs $RUNNING and not $VERSION. Hosting was left as it was."
  exit 1
fi

# Replaces the rules the project has. The service is not affected: rules do not apply to it.
echo "Deploying Firebase Hosting and the Firestore rules"
"${FIREBASE[@]}" deploy --only hosting,firestore:rules --project "$GCP_PROJECT"

echo "Done. $CLIENT_URL runs $VERSION"
