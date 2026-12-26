#!/usr/bin/env bash
# Builds the image and checks it against the Firebase emulators, with invented data. GitHub Actions runs the same.
# Needs Linux, Docker or Podman, Java 25 or newer, and `npm ci`. PORT moves the site when 18080 is taken.
set -euo pipefail
cd "$(dirname "$0")/.."

IMAGE=localhost/dance-library:test
if [ "${1:-}" != --on-emulators ]; then
  # Podman's own image format has no health check. Docker ignores this.
  BUILDAH_FORMAT=docker docker build -t "$IMAGE" .
  exec npx --yes firebase-tools@16.0.1 emulators:exec --config tests/server/firebase.json \
    --project demo-dance-library "scripts/test-image.sh --on-emulators"
fi

PORT=${PORT:-18080}
SITE=http://localhost:$PORT
NAME=dance-library-test
VERSION=$(node -p 'require("./package.json").version')
fail() { echo "FAILED: $1"; exit 1; }
finish() {
  STATUS=$?
  [ $STATUS = 0 ] || docker logs "$NAME" || true
  docker rm -f "$NAME" >/dev/null 2>&1 || true
}
trap finish EXIT

LOCAL=$(docker run --rm "$IMAGE" find /app -path /app/node_modules -prune -o -type f \
  \( -name '.env*' -o -name '*.env' -o -name '*.log' -o -name '*service-account*.json' -o -name og-image.jpg \) -print)
[ -z "$LOCAL" ] || fail "local files in the image: $LOCAL"
echo "ok: no local settings or credentials in the image"

if ANSWER=$(docker run --rm "$IMAGE" 2>&1); then fail "it starts without settings"; fi
[[ $ANSWER == *"Missing settings: FIREBASE_PROJECT_ID"* ]] || fail "without settings it says: $ANSWER"
echo "ok: without settings it stops and names them"

FIREBASE_PROJECT_ID=demo-dance-library node scripts/seed-demo.ts
# The host's network, because the emulators listen on 127.0.0.1.
docker run -d --name "$NAME" --network host \
  -e PORT="$PORT" -e CLIENT_URL="$SITE" -e FIREBASE_PROJECT_ID=demo-dance-library -e FIREBASE_API_KEY=demo \
  -e FIREBASE_AUTH_DOMAIN=demo-dance-library.firebaseapp.com -e FIREBASE_APP_ID=demo \
  -e FIRESTORE_EMULATOR_HOST -e FIREBASE_AUTH_EMULATOR_HOST "$IMAGE" >/dev/null

for _ in $(seq 60); do
  HEALTH=$(docker inspect --format '{{.State.Health.Status}}' "$NAME")
  [ "$HEALTH" = healthy ] && break
  sleep 1
done
[ "$HEALTH" = healthy ] || fail "after a minute the container is $HEALTH"
[ "$(curl -fsS "$SITE/health")" = '{"status":"ok"}' ] || fail "/health"
echo "ok: healthy"

[ "$(docker exec "$NAME" id -un)" = node ] || fail "it does not run as the user node"
echo "ok: not root"

CONFIG=$(curl -fsS "$SITE/api/config")
[[ $CONFIG == *"\"version\":\"$VERSION\""* && $CONFIG == *'"projectId":"demo-dance-library"'* ]] || fail "/api/config: $CONFIG"
echo "ok: /api/config has $VERSION and the settings of the container"

HOME_PAGE=$(curl -fsS "$SITE/")
[[ $HOME_PAGE == *"<title>Dance Move Library</title>"* ]] || fail "the home page has no title"
SCRIPT=$(grep -oE '/assets/[^"]+\.js' <<<"$HOME_PAGE" | head -1)
[[ $(curl -fsSI "$SITE$SCRIPT") == *immutable* ]] || fail "$SCRIPT is not cached"
[ "$(curl -sS -o /dev/null -w '%{http_code}' "$SITE/assets/gone.js")" = 404 ] || fail "a missing asset is not 404"
echo "ok: home page and $SCRIPT"

# Read from Firestore. The first video is for a class level, the sixth is public.
[[ $(curl -fsS "$SITE/video/demo-video-6") == *"<title>Salsa: Demonstração"* ]] || fail "a public video has no title"
[[ $(curl -fsS "$SITE/video/demo-video-1") == *"<title>Dance Move Library</title>"* ]] || fail "a restricted video shows"
echo "ok: public video described, restricted video not"

docker stop "$NAME" >/dev/null
[ "$(docker inspect --format '{{.State.ExitCode}}' "$NAME")" = 0 ] || fail "it did not stop by itself"
echo "ok: stops cleanly"
