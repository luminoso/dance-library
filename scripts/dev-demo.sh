#!/usr/bin/env bash
# The server and the website on the Firebase emulators with invented data. Needs Java 25 or newer, no Google project
# and no .env. PORT moves the server when 3001 is taken.
set -euo pipefail
cd "$(dirname "$0")/.."

export FIREBASE_PROJECT_ID=demo-dance-library
export FIREBASE_API_KEY=demo
export FIREBASE_AUTH_DOMAIN=demo-dance-library.firebaseapp.com
export FIREBASE_APP_ID=demo
export CLIENT_URL=http://localhost:3000
export CONTACT_EMAIL=escola@example.com

exec npx --yes firebase-tools@16.0.1 emulators:exec --project "$FIREBASE_PROJECT_ID" --only auth,firestore \
  "node scripts/seed-demo.ts && { node --watch server/index.ts & npx vite; }"
