#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

PROJECT=my-project-id
REGION=europe-west1
SERVICE=dance-movie-gallery-server
ACCOUNT=you@example.com
CLIENT_URL=https://my-project-id.web.app

TARGET=${1:-all}
case "$TARGET" in
  server|web|all) ;;
  *) echo "Usage: scripts/deploy.sh [server|web|all]"; exit 1 ;;
esac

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
  # --set-env-vars would drop the FIREBASE_* variables the service already carries.
  gcloud run deploy "$SERVICE" \
    --source server \
    --region "$REGION" \
    --project "$PROJECT" \
    --update-env-vars "NODE_ENV=production,CLIENT_URL=$CLIENT_URL"
fi

if [ "$TARGET" != "server" ]; then
  echo "Deploying the site to Firebase Hosting"
  npx --yes firebase-tools deploy --only hosting --project "$PROJECT"
fi

echo "Done. The site is at $CLIENT_URL"
