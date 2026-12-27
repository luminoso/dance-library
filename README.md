# Dance Move Library

A private, members-only library of YouTube dance event and class recordings. Each video is tagged with its dance and with the moves taught, each move at its timestamp. Every approved user sees the events, and of the classes only the levels they are allowed. Teachers run it from an admin area. The interface is in European Portuguese, and in English for whoever chooses it.

This project is 100% vibe coded: AI coding agents wrote all of it, with a person directing the work. Treat it as unreviewed code. Read it and test it against your own needs before you trust it in production or with other people's data.

![The library on a computer: search and filters above the events of 2026, each a card with a picture, its name, month, number of videos and dances](docs/screenshots/library.png)

- The library opens on its events, year by year, with the classes on a tab beside them.
- It has free-text search and filters for category, dance and move, each option with the number of videos it would match.
- On a video's page the moves are listed beside the player. Choosing one plays the video from its timestamp, and it can loop.
- Teachers add a video from its YouTube link and tag the moves while it plays.
- People sign in with Google. A new account waits until an admin approves it and chooses its class levels.
- Admins rename, merge and delete dances, moves and categories across every video at once. An audit log keeps every change.
- Admins see how much the library is used: views and visits over time, the most viewed videos and events, and the most active people. It never stores which videos a person watched.
- A shared link shows a preview of the video, for public videos only.

It is one server that also serves the website, published as a Docker image. The data is in Firestore and sign-in is Firebase Authentication, so you need a Firebase project. The free plan is enough to run the image on your own machine.

## Try it

This runs the whole library on the Firebase emulators with invented videos and people. It needs Node.js 22.18 or newer and Java 25 or newer, and no Google project.

```sh
git clone https://github.com/luminoso/dance-library.git
cd dance-library
npm ci
npm run dev:demo
```

Open http://localhost:3000, press the Google button and pick a person. Ana Duarte is an admin, Rui Matos sees the events and one class level, and Tiago Nunes is still waiting for approval. Everything is forgotten when you stop it.

## Run it with Docker

Set up Firebase first, as the next section explains. Then, in an empty folder:

```sh
curl -O https://raw.githubusercontent.com/luminoso/dance-library/main/compose.yaml
curl -o .env https://raw.githubusercontent.com/luminoso/dance-library/main/.env.example
```

Fill in `.env`, put the service account's key next to it as `service-account.json`, and start it:

```sh
docker compose up -d
docker compose logs
```

The library is at http://localhost:8080. If a setting is missing, the log names it. If the log says that Firestore cannot be read, check that user 1000, who runs the server in the container, may read the key file.

Run one copy only. Each keeps the list of videos in memory, so a second one would show old data.

On a public address, put it behind a reverse proxy with a certificate.

To update, run `docker compose pull` and `docker compose up -d`. To stay on one version, set `IMAGE` in `.env`, such as `ghcr.io/luminoso/dance-library:0.9`.

## Set up Firebase

In the [Firebase console](https://console.firebase.google.com):

1. Create a project.
2. Under Firestore Database, create a database in production mode. Its location cannot be changed later.
3. Under Authentication, turn on Google as a sign-in provider. In its settings, add the host of your site to the authorized domains, `localhost` included if you use it.
4. In the project settings, add a web app. Its `apiKey`, `authDomain`, `projectId` and `appId` go in the settings below.

### Close the database to browsers

The web app's settings are public: every visitor's browser gets them. With them, anybody can sign in with Google and talk to Firestore without going through this server, so the database itself has to refuse. Only the server needs access, and rules do not apply to it. [`firestore.rules`](firestore.rules) refuses everything else.

`scripts/deploy.sh` publishes that file every time it runs. If you run the image on your own machine, do it once by hand: in the console, under Firestore Database, Rules, replace what is there with the file's content and press Publish. Check this on an existing project too. With open rules, anybody can read every name and email address and make themselves an admin.

### Give the server access

Outside Google Cloud the server needs the key of a service account that may read and write Firestore. With the `gcloud` CLI:

```sh
PROJECT=my-project-id
gcloud iam service-accounts create dance-library --project "$PROJECT"
gcloud projects add-iam-policy-binding "$PROJECT" --condition None --role roles/datastore.user \
  --member "serviceAccount:dance-library@$PROJECT.iam.gserviceaccount.com"
gcloud iam service-accounts keys create service-account.json --project "$PROJECT" \
  --iam-account "dance-library@$PROJECT.iam.gserviceaccount.com"
```

The key opens the whole database. Keep it out of git and backups that others can read. On Cloud Run no key is needed.

## The first admin

Set `ADMIN_EMAIL` to your Google address before you sign in for the first time. Whoever signs in with it becomes an admin while the library has none. After that, approve people under Admin, Users.

Without `ADMIN_EMAIL`, sign in once, open your document in the `users` collection in the Firestore console, and set `status` to `approved` and `role` to `admin`.

## Settings

The server reads them when it starts. With Docker and for local work they are in `.env`, which [`.env.example`](.env.example) explains. For Cloud Run they are in `scripts/deploy.env`.

| Setting                | What it is                                                                                    |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `FIREBASE_PROJECT_ID`  | The Firebase project.                                                                         |
| `FIREBASE_API_KEY`     | From the web app in the project settings.                                                     |
| `FIREBASE_AUTH_DOMAIN` | From the same place, such as `my-project-id.firebaseapp.com`.                                 |
| `FIREBASE_APP_ID`      | From the same place.                                                                          |
| `CLIENT_URL`           | Where people reach the site. Link previews are built from it.                                 |
| `CONTACT_EMAIL`        | Optional. The address people write to, shown on the About, privacy and terms pages.           |
| `OG_IMAGE`             | Optional. The picture in link previews, as a full address or a path on your site.             |
| `ADMIN_EMAIL`          | Optional. Who becomes the first admin.                                                        |
| `PORT`                 | Optional. 8080 in the image, 3001 otherwise. For `compose.yaml` set `HTTP_PORT` instead.      |

For your own preview picture with Firebase Hosting, save it as `hosting/og-image.jpg`, which git ignores, and set `OG_IMAGE=/og-image.jpg` in `scripts/deploy.env`. Hosting serves it before it asks the server. The image does not have that file, so with Docker alone give the full address of a picture that is online.

Before you invite people, read the About page, the privacy policy and the terms of service at `/about`, `/privacy` and `/terms`. If a text does not fit your school, change it in `src/lib/about.ts` or `src/lib/legal.ts`.

## Deploy to Cloud Run and Firebase Hosting

`scripts/deploy.sh` puts the released image on Cloud Run, points Firebase Hosting at it and publishes `firestore.rules`. Nothing is built on your computer. It needs the `gcloud` CLI, Node.js and a project on the Blaze plan, which Cloud Run requires.

Once per project:

1. Run `gcloud services enable run.googleapis.com --project my-project-id`.
2. Give the service account that Cloud Run uses the Cloud Datastore User role. Unless you chose another, it is the Compute Engine default service account.
3. Copy `scripts/deploy.env.example` to `scripts/deploy.env` and fill it in.
4. If your service has another name or region, change `serviceId` and `region` in `firebase.json` to match.

Then, for every version:

```sh
scripts/deploy.sh          # the version in package.json
scripts/deploy.sh 0.9.0    # or another one
```

It checks the live site and your logins, deploys the image, asks the new service for its version, and only then deploys Hosting and the Firestore rules. The first time, `gcloud` asks whether to allow unauthenticated invocations. Answer yes: Hosting calls the service without signing in, and the library checks who is there by itself.

The script keeps the service at one instance, for the same reason that you run one container.

The rules it publishes replace the ones your Firebase project has, and they refuse every browser and phone. If another app reads the same Firestore database directly, that app stops working, so give the library a project of its own.

### Billing kill switch

`scripts/billing-kill-switch/` holds an optional Cloud Function that detaches the billing account from the project when spending passes a budget. That takes the site offline until you link billing again. Create the budget in the Cloud Billing console, set `BILLING_BUDGET` in `scripts/deploy.env`, and run `scripts/billing-kill-switch/setup.sh`. It is safe to run again.

## Upgrade from 0.8

The settings have new names and the deploy script works in another way, so do not go straight to 0.9.0. First deploy 0.8.1 from its own tag, with `git fetch --tags` and `git checkout v0.8.1`, and come back with `git checkout main`. The [changelog](CHANGELOG.md) has all the steps under 0.9.0, in order. The data stays as it is.

## Development

```sh
npm ci
npm run dev:demo    # website on :3000 and server on :3001, on the emulators
npm run check       # formatting, lint, types and unit tests
npm run test:server # server tests, on emulators of their own
npm run test:e2e    # browser tests, on the built site
```

`npm run test:e2e` builds the site and serves it as the image does, under its real security headers, on port 3100. YouTube is replaced by a fake player. Before its first run, download the browser with `npx playwright install chromium`.

`scripts/test-image.sh` builds the Docker image and checks it against the emulators. It needs Linux with Docker or Podman. The demo and these tests use different ports, so they can all run at the same time. To use your own build with Compose, run `docker compose -f compose.yaml -f compose.build.yaml up -d --build`.

To work with a real Firebase project, use a separate one for development. Fill in `.env`, run `gcloud auth application-default login`, then `npm run dev`. `npm run build` and `npm start` run the built site on http://localhost:3001.

The server is TypeScript that Node runs directly, in `server/`. The website is React, in `src/`. What they share is in `shared/`. GitHub Actions runs all these tests on every pull request.

- [CONTEXT.md](CONTEXT.md): the domain terms used in code and in the interface.
- [PRODUCT.md](PRODUCT.md): who the library is for and what it must do.
- [DESIGN.md](DESIGN.md): the design system.
- [docs/adr/](docs/adr/): architecture decision records.

### Release a version

1. Run `npm version 1.2.0 --no-git-tag-version` and describe the version in `CHANGELOG.md` under a heading such as `## [1.2.0] - 2027-01-31`. Merge both to `main`.
2. To try it first, tag a release candidate on `main`: `git tag v1.2.0-rc.1` and `git push origin v1.2.0-rc.1`. `package.json` keeps saying `1.2.0`.
3. Tag the version: `git tag v1.2.0` and `git push origin v1.2.0`.

The tag starts the release. It stops if the tag, `package.json` and the changelog disagree, or if a test fails. It also stops if that version already has a release on GitHub, so running it again cannot move `latest` back. Then the image goes to `ghcr.io/luminoso/dance-library` for Intel and ARM computers, with the tags `1.2.0`, `1.2` and `latest`, and a GitHub release is made from the changelog. A release candidate gets only its own tag and is marked as a pre-release.

GitHub may keep the first image private. If so, make the package public in its settings on GitHub, or nobody can download it, Cloud Run included.

## Licence

The library is under the [GNU Affero General Public License, version 3](LICENSE). Anyone may use, change and share it, also commercially. If you give a changed version to others, or let them use it over a network, you must offer them its source code under the same licence.
