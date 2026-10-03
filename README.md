# Dance Move Library

A private, members-only library of YouTube dance class and event recordings. Each video is tagged with its dance and with the moves taught, each move at its timestamp, and each user sees only the class levels and events their access allows. Teachers run it from an admin area. The interface is in European Portuguese and English.

This project is 100% vibe coded: AI coding agents wrote all of it, with a person directing the work. Treat it as unreviewed code. Read it and test it against your own needs before you trust it in production or with other people's data.

![The library on a computer: search and filters above a grid of video cards, each showing its title, dance, class date, length and moves](docs/screenshots/library.png)

## Features

- Library with free-text search and filters for category, dance and move, each option showing how many videos it would match, plus sorting by class date, length or number of moves.
- Video page with the moves listed beside the player. Choosing a move plays the video from its timestamp.
- Add video form for teachers: paste a YouTube link, pick the dance and category, and tag moves while the video plays with Now, which takes the player's current time.
- Sign-in with Google. New accounts wait until an admin approves them, and each approved user gets a list of allowed class levels and, optionally, event access.
- Admin tables for users and for the dance, move and category names, which can be renamed, merged or deleted across every video at once.
- Audit log of approvals, access changes and every edit to videos and tags, shown in the reader's language.
- Link previews for shared links to public videos.

## Stack

- Client: React 19, Vite and Tailwind CSS v4, served from Firebase Hosting.
- Server: Express on Cloud Run. Firebase Hosting sends `/api/**` and `/video/**` to it.
- Data: Firestore.
- Sign-in: Firebase Authentication with Google.

## Run locally

You need Node.js 22 or newer, the `gcloud` CLI and a Firebase project with Firestore and Authentication turned on. The local server reads and writes that project's Firestore, so use a separate project for development.

Install the dependencies for the client and the server:

```sh
npm install
(cd server && npm install)
```

The client reads these variables from `.env` in the repository root:

- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`: the web app config from the Firebase console.
- `VITE_API_BASE_URL`: where the API lives. It defaults to `/api`, which is right for Firebase Hosting. For local work, put `VITE_API_BASE_URL=http://localhost:3001/api` in `.env.development.local` so production builds keep the default.
- `VITE_SITE_URL` (optional): the public URL of the site, such as `https://my-project-id.web.app`. Link previews use it for their URL and image. Without it, the previews have no URL and a relative image.
- `VITE_OG_IMAGE` (optional, default `/og-default.png`): the path of the link preview image under `public/`.
- `VITE_CONTACT_EMAIL` (optional): the address for account deletion requests, shown on the terms of service. Without it, the page asks people to contact the site administrator.

The server reads these from `server/.env`:

- `FIREBASE_PROJECT_ID`: the Firebase project ID.
- `PORT` (optional, default 3001).
- `CLIENT_URL` (optional, default `http://localhost:3000`): the origin the server accepts requests from.
- `NODE_ENV` (optional): `development` adds stack traces to error responses.

The server reaches Firestore with Application Default Credentials, so it needs no key file. Sign in once with `gcloud auth application-default login`. If `gcloud` warns about a quota project, run `gcloud auth application-default set-quota-project <PROJECT_ID>`. To use a service account key file instead, set `GOOGLE_APPLICATION_CREDENTIALS` to its path.

Start each side in its own terminal:

```sh
npm run dev                 # client on http://localhost:3000
cd server && npm run dev    # server on http://localhost:3001
```

Every new account starts as pending. To get your first admin, sign in once, then open your document in the `users` collection in the Firestore console and set `status` to `approved` and `role` to `admin`. From then on, approve people from the admin area.

Run the tests with `npm test` in the root, in `server/` and in `scripts/billing-kill-switch/`.

## Deploy

You need the `gcloud` CLI. `scripts/deploy.sh` runs the Firebase CLI through `npx`.

Copy `scripts/deploy.env.example` to `scripts/deploy.env` (git-ignored) and fill it in. The scripts read these variables from that file, or from the environment when the file is missing, and stop with a list of any that are unset:

- `GCP_PROJECT`: the Google Cloud and Firebase project ID.
- `GCP_REGION`: the region for the Cloud Run service and the kill switch function.
- `GCP_ACCOUNT`: the Google account the scripts sign in to `gcloud` with.
- `RUN_SERVICE`: the Cloud Run service name.
- `CLIENT_URL`: the public URL of the site.
- `BILLING_BUDGET`: the budget for the kill switch, as `billingAccounts/<account>/budgets/<budget>`. Only the kill switch needs it.

`firebase.json` names the Cloud Run service and its region in the rewrites for `/api/**` and `/video/**`. Change them there to match `RUN_SERVICE` and `GCP_REGION`.

`scripts/deploy.sh [server|web|all]` deploys `all` by default. It warns about uncommitted changes, checks the `gcloud` and Firebase logins, then type-checks, builds and tests the client and the server. After that it deploys the server to Cloud Run with `NODE_ENV=production` and `CLIENT_URL`, capped at one instance because each instance keeps its own copy of the video list, and the client to Firebase Hosting.

On Cloud Run the server uses the service's runtime service account, so it needs no key. That account needs the Cloud Datastore User role (`roles/datastore.user`). The script does not set `FIREBASE_PROJECT_ID`. Set it on the Cloud Run service once, for example in the Cloud Run console, and later deploys keep it. On a new project the first server deploy creates the service, but it cannot start until `FIREBASE_PROJECT_ID` is set.

Before the first web deploy, set `VITE_SITE_URL` and `VITE_CONTACT_EMAIL` in `.env` and read the legal pages in `i18n/legal.ts`. To run the Firebase CLI by hand, copy `.firebaserc.example` to `.firebaserc` (git-ignored) and put your project ID in it. `scripts/deploy.sh` does not need it.

### Billing kill switch

`scripts/billing-kill-switch/` holds an optional Cloud Function that detaches the billing account from the project when spending passes a budget, which takes the site offline until you link billing again. Create the budget in the Cloud Billing console first, set `BILLING_BUDGET`, then run `scripts/billing-kill-switch/setup.sh`. It is safe to run again.

### Title backfill

Videos saved before the server started reading YouTube titles have no title. Run this once to fill them in. It uses `FIREBASE_PROJECT_ID` from `server/.env` and your Application Default Credentials, like the local server:

```sh
cd server && npx tsx scripts/backfill-youtube-titles.ts
```

It prints one line per video. Private videos have no public title and keep showing the dance name. A new installation does not need it.

## Design and docs

- [CONTEXT.md](CONTEXT.md): the domain terms used in code and in the interface.
- [PRODUCT.md](PRODUCT.md): who the library is for and what it must do.
- [DESIGN.md](DESIGN.md): the design system.
- [docs/adr/](docs/adr/): architecture decision records.
