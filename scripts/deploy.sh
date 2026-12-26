#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# The steps below still expect the layout of 0.8.1 and would deploy a broken server.
echo "This code cannot be deployed yet. Deploy 0.8.1 from the main branch."; exit 1

TARGET=${1:-all}
case "$TARGET" in
  server|web|all) ;;
  *) echo "Usage: scripts/deploy.sh [server|web|all]"; exit 1 ;;
esac

if [ -f scripts/deploy.env ]; then
  set -a; . scripts/deploy.env; set +a
fi
MISSING=
for VAR in GCP_PROJECT GCP_REGION GCP_ACCOUNT RUN_SERVICE CLIENT_URL; do
  [ -n "${!VAR:-}" ] || MISSING="$MISSING $VAR"
done
if [ -n "$MISSING" ]; then
  echo "Missing:$MISSING. Set them in scripts/deploy.env (copy scripts/deploy.env.example) or in the environment."
  exit 1
fi
PROJECT=$GCP_PROJECT
REGION=$GCP_REGION
SERVICE=$RUN_SERVICE
ACCOUNT=$GCP_ACCOUNT

if [ -n "$(git status --porcelain)" ]; then
  echo "Warning: the working tree has uncommitted changes."
fi
AHEAD=$(git rev-list --count origin/main..main 2>/dev/null || echo 0)
if [ "$AHEAD" -gt 0 ]; then
  echo "Warning: main is $AHEAD commit(s) ahead of origin/main."
fi

echo "Checking the gcloud account"
if [ "$(gcloud auth list --filter=status:ACTIVE --format='value(account)')" != "$ACCOUNT" ]; then
  gcloud auth login "$ACCOUNT"
fi
gcloud config set project "$PROJECT" --quiet >/dev/null

if [ "$TARGET" != "server" ]; then
  echo "Checking the Firebase login"
  if ! npx --yes firebase-tools projects:list --project "$PROJECT" >/dev/null 2>&1; then
    # A stale cached session makes plain login a no-op, so force a re-auth.
    npx --yes firebase-tools login --reauth
  fi
fi

echo "Checking and building the site"
npx tsc --noEmit
npm run build
npm test

echo "Checking and building the server"
(cd server && npx tsc --noEmit && npm run build && npm test)

if [ "$TARGET" != "web" ]; then
  echo "Deploying the server to Cloud Run"
  # --set-env-vars would drop FIREBASE_PROJECT_ID, which the service already carries.
  # One instance: each keeps its own video cache (docs/adr/0002).
  gcloud run deploy "$SERVICE" \
    --source server \
    --region "$REGION" \
    --project "$PROJECT" \
    --max-instances 1 \
    --update-env-vars "NODE_ENV=production,CLIENT_URL=$CLIENT_URL"
fi

if [ "$TARGET" != "server" ]; then
  echo "Deploying the site to Firebase Hosting"
  npx --yes firebase-tools deploy --only hosting --project "$PROJECT"
fi

echo "Done. The site is at $CLIENT_URL"
