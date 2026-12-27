# Instructions for coding agents

Dance Move Library: a members-only library of YouTube dance recordings. One package builds one Docker image that serves the website and its API. The data is in Firestore, sign-in is Firebase Authentication.

## Layout

- `server/`: Hono server. Node runs the TypeScript directly, there is no build. Settings are read in `env.ts`.
- `shared/`: what both sides use. `types.ts` has every type that goes over the wire.
- `src/`: React website. File routes in `pages/`, base components in `components/ui/`, texts in `locales/`, theme in `styles.css`.
- `tests/`: unit tests, `tests/server/` on emulators, `tests/e2e/` in a browser, with a fake YouTube. A browser test fails on any error in the console.
- `scripts/`: demo data, image check, deploy, release notes, billing kill switch.
- `docs/adr/`: decisions. Read the ones on your subject before you change it, and add one when you overturn it.

## Commands

- `npm run dev:demo`: website on 3000 and server on 3001, with invented data.
- `npm run check`: formatting, lint, types, unit tests. Run it before every commit.
- `npm run test:server`: after a change in `server/` or `shared/`.
- `npm run test:e2e`: after a change in what people see, or in the server's headers. It builds the site and serves it as the image does, on port 3100.
- `scripts/test-image.sh`: after a change in `Dockerfile`, `.dockerignore`, dependencies or settings.

The emulators need Java 25 or newer. The demo and each of the last three have emulator ports of their own, in `firebase.json` and `tests/*/firebase.json`, so they can all run at the same time.

## Rules

- This repository is public. Never commit or print the values of an installation: `.env`, `scripts/deploy.env`, `.firebaserc`, key files, project IDs, the school's name, people's names or email addresses. Invent data, with `example.com` addresses.
- Work on emulators only. Never point the server, a script or a test at a real Firebase project, and never deploy unless the user asks.
- `server/`, `shared/` and `src/` files that a test loads import with relative paths and the `.ts` ending. `@/` and `@shared/` work in browser code only. `src/` and `server/` never import each other.
- Stored documents have old shapes: videos without a title or date, dates as strings or Timestamps, audit rows in English prose. Every reader accepts them. Never rename a collection or a field.
- Who may see a video is decided in `server/visibility.ts` and nowhere else. A restricted video answers like a missing one.
- Which videos a person watched is stored and logged nowhere: not in Firestore, a log line or an audit event (ADR 0009).
- Run one instance. The list of videos is cached in memory (ADR 0002).
- The look is in `DESIGN.md`: warm dark base, one amber signal, Archivo, one radius, a 4-point scale. Use its tokens and the components in `components/ui/`. Update it when you change the look.
- Everything works on a phone and with a keyboard. Whatever takes time shows that it does, and an error says what to do next.
- Every text exists in both files in `src/locales/`, in English and in European Portuguese, never Brazilian. Use the words of `CONTEXT.md`. Plain sentences, sentence case, no em dashes.
- Describe what users or deployers notice in `CHANGELOG.md`, under the version in `package.json`. A step for deployers goes there too.
- Commit in small steps with a plain imperative subject.
