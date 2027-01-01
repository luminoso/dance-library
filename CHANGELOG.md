# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) from 0.9.0 on, and versions follow [Semantic Versioning](https://semver.org/).

## [0.13.2] - 2027-01-01

Deployers: if you use the optional billing kill switch, run `scripts/billing-kill-switch/setup.sh` again. Nothing changes on the site.

### Changed

- Deployers: the billing kill switch runs on Node.js 24. Google deprecates Node.js 22 on 30 April 2027.

## [0.13.1] - 2027-01-01

Deployers: if you use the optional billing kill switch, run `scripts/billing-kill-switch/setup.sh` again. The account it runs as had no role to read the project, and the new setup adds one. The old function stopped when it could not read whether billing is on. The new one logs a warning and goes on to ask for billing to be detached.

### Fixed

- While the changes to a video are being saved, the edit form is locked, so nothing you type in that moment gets lost. Once they are saved, leaving the page no longer asks about unsaved changes.
- Changing the dance of a video keeps its moves and their times, and the form asks for a name for each one. They used to disappear. Go back to the first dance and the video's own names return.
- A new dance, class level, event or move typed in other capitals than one in use, such as "salsa" for "Salsa", no longer makes a second name. The form says which name the video gets.
- Renaming something to a name already in use makes the two one. The dialog now says so before you confirm, and that it cannot be undone.
- When the names of dances, moves, class levels and events do not load, the video form says so and has a "Try again" button. So does the dialog for a person's access, which used to say that there were no class levels.
- A video that was deleted shows "Video not found" also if you had opened it before. The page used to go on showing the old copy.
- Approving somebody shows on their row that it is under way, and a second click sends nothing.
- Signing out reacts at once and waits 3 seconds at most for the library to answer.
- Deployers: `scripts/deploy.sh` also deploys while the site answers with a server error. It used to refuse, so a new version could not repair a site that was down.

## [0.13.0] - 2026-12-28

### Added

- The page of an event's video lists the event's other videos under the player.

### Changed

- A click on an event opens the player with its newest video. The page of the event, with its filters, is still there: choose the event in the Category filter, or its name on the page of a video.
- "Back to library" returns to the place in the library where the video was opened. The browser's Back button also does so after a long video, where it used to end up at the top.

## [0.12.0] - 2026-12-27

Deployers: read the new text of the privacy policy at `/privacy` before you update. From this version on the library counts how people use it, and the policy says so. If the text does not fit your school, change it in `src/lib/legal.ts` first.

### Added

- Admins have a Statistics page. It shows the views, the visits and the active people of the last 30 days, the last 12 months or all time, with a chart of the views and lists of the most viewed videos and events. A second list has the most active people, with their views, visits and last visit since counting began.
- A view counts once somebody has played a video for 10 seconds, and a visit once a day. Admins are not counted. The library does not store which videos a person watched.

### Changed

- The privacy policy says what is counted, what admins see of it, what stays in the browser, and that the service that runs the server may log requests.
- Deployers: the counts are in a new Firestore collection, `daily_stats`, and in the fields `view_count`, `visit_count` and `last_visit_day` on `users`. They need no index, no new rule and no setting, and 0.11.0 ignores them. Counting starts with this version, so the page is empty at first.

## [0.11.0] - 2026-12-27

### Added

- An About page says what the library is, how it works and who made it, with a link to its source code on GitHub. Anybody can read it without signing in.

### Changed

- The footer links to the About page in place of GitHub.

## [0.10.1] - 2026-12-26

### Added

- The footer links to the source code of the library on GitHub.

## [0.10.0] - 2026-12-26

Deployers, before you update: from this version on every approved user sees every event video, also one that carries a class level too. If a video should stay with its class, take the event off it first.

### Added

- The library opens on its events, year by year, with the newest first. Each card has the event's picture, its month, its number of videos and its dances, and opens the videos of that event. From two years on, a row of years jumps to each one, and on a computer the year stays in sight while you scroll. Events whose videos have no date come last.
- Two tabs, Events and Classes, lead to the event cards and to the class videos. Search and filters still cover everything, whichever tab you start from.
- The page of a video links to its event.

### Changed

- Everybody who is approved can watch the videos of every event. Class videos stay limited to the class levels a person is allowed.
- Teachers: event access is no longer a setting. It is gone from the access dialog, the users table and its filter, and approving somebody is enough for them to see the events. An event video still gets no link preview, and the video form says who will see the video.
- Teachers: events come before class levels in the filters, the video form, Manage categories and on the video cards. "Class date" now reads "Date".
- Link previews and the site's description name the events before the classes.
- The privacy policy says that the library keeps your class levels, and that an older account may still hold the event setting it no longer uses.
- In Portuguese the audit log calls its rows "registos", so they are not taken for dance events.
- Deployers: `has_event_access` stays on the accounts that have it, and nothing reads or writes it. If you go back to 0.9.1, the old accounts have the access they had, and accounts made since then need event access from an admin.

## [0.9.1] - 2026-12-26

### Added

- The library has a licence: the GNU Affero General Public License, version 3. If you let others use a version you changed, offer them its source code.

### Changed

- The library opens in Portuguese on a first visit, whatever language the browser prefers. A language you choose is still kept.
- Google's sign-in window and the YouTube player use the language of the library.
- Link previews are in Portuguese.
- Deployers: the billing kill switch now uses version 5 of `functions-framework`. If you use it, run `scripts/billing-kill-switch/setup.sh` again, or the old version keeps running.

## [0.9.0] - 2026-12-26

### Added

- The address of the library holds its search, filters, order and page. Reloading keeps them, the browser's Back button steps through them, and a filtered list can be sent as a link.
- Every move of a video has a button that copies a link to its second. With a Move filter on, a video opens where that move is taught.
- The language you choose is kept. On a first visit the site follows the browser: English if the browser prefers it, Portuguese otherwise.
- The library is one Docker image, `ghcr.io/luminoso/dance-library`, that serves both the website and its API. It reads every setting when it starts and stops with a list of names if one is missing. `compose.yaml` and `.env.example` run it on your own machine; `compose.build.yaml` builds it from the source.
- `npm run dev:demo` runs the whole library on the Firebase emulators with invented videos and people, so you can try it without a Google project. It needs Java 25 or newer.
- A new installation can name its first admin: set `ADMIN_EMAIL`, and whoever signs in with that Google address becomes an admin while the library has none.

### Changed

- A video opened from the library is on screen at once, and a move tapped before YouTube has loaded plays as soon as it can.
- A library that cannot be reached no longer looks like an empty one: the page gives the reason and a Try again button. When YouTube does not load a video, there is a link to open it on YouTube.
- Teachers: the video form says who will see the video and asks before you leave with unsaved changes. It also takes links to YouTube Shorts and live videos, and Edit accepts a new link for a video whose old one never worked.
- The playback speeds and Loop move are at the top of the moves list, so on a phone they are in reach while you watch. With a phone on its side, tapping a move brings the player back into view.
- Teachers: approving an account opens its access settings, so a new student can see their classes right away. Merging starts with nothing chosen, and deleting a dance says how many videos go with it.
- Teachers: on a computer, the form that edits a video is as tall as the player, and Save and Cancel stay in sight while you scroll it.
- Search ignores accents: "balanco" finds "Balanço", and the other way round.
- Dance now comes right after the search, before Category, and English dates put the day first.
- Clear filters shows only when there is something to clear, and on a phone the button that opens the other filters says Fewer filters while they are open.
- The audit log gives times to the minute and keeps each on one line on a computer.
- Teachers: renaming starts from the current name, Enter confirms, and if a change fails the dialog stays open with what you typed and says why.
- Teachers: Delete all rejected is now in the Rejected tab. A class level someone has access to stays in their access list even after its last video is gone.
- The privacy policy says what the library stores, what Google and YouTube receive, and that the library does no tracking.
- When the database cannot be reached, the server says so within seconds and does not sign people out.
- The audit log keeps the ID of whoever made a change, records a new date only when the day is another one, and no longer lists sign-outs of people who were never approved.
- Every page carries a content security policy, and one account can sign in and out 30 times a minute at most.
- Deployers: the rules that close Firestore to browsers are now a file, `firestore.rules`, and `scripts/deploy.sh` publishes it together with Hosting. It replaces the rules your project has.
- Developers: the server and the website share one `package.json` in the repository root and need Node.js 22.18 or newer. Run `npm install` there, and delete `server/node_modules` and `server/dist` if you have them from 0.8.1: the server would keep loading the old packages.

### Fixed

- Reloading a page no longer shows the sign-in page for a moment. If you are signed out, the page says why, and after signing in you are on the page you asked for.
- Move times marked before the moves had names were lost when saving. Now the form asks for the names first.
- Loop move shows its range at once, also before the first move.
- On tablets the header and the admin pages use the phone layout, so names and tabs are no longer cut off. On a phone, Manage users shows the email under the name and the audit log shows the whole sentence without scrolling sideways.
- Pages can be used with the keyboard alone, and screen readers hear which page opened.
- Two admins can no longer remove each other at the same moment and leave the library without one.
- Manage users lists everybody, also accounts from before the library recorded when they were created.
- Videos whose class date was stored in an old format now sort by that date instead of last.
- Two people saving the same video at once no longer mix their moves. If somebody else changed a video while you were editing it, saving says so, keeps what you entered and offers the new version.

### Upgrading from 0.8

In this order:

1. Deploy 0.8.1 in full, with its own script: `git fetch --tags`, `git checkout v0.8.1`, `npm install`, `npm install --prefix server`, then `scripts/deploy.sh`. The script of 0.9.0 checks the live site for this and stops if it was skipped.
2. If you never ran the YouTube title backfill, run it now, still on 0.8.1: `cd server && npx tsx scripts/backfill-youtube-titles.ts`. It is gone in 0.9.0. A video without a title also gets one the next time you save it.
3. Come back with `git checkout main` and `git pull`, delete `server/node_modules` and `server/dist`, and run `npm install` in the root.
4. Fill in the new variables in `scripts/deploy.env`; `scripts/deploy.env.example` lists them. Keep a copy of the root `.env` in case you go back. That file is now for running the server yourself, and `server/.env` is not read any more. The values of your old `.env` go here:
   - `VITE_FIREBASE_API_KEY` is `FIREBASE_API_KEY`.
   - `VITE_FIREBASE_AUTH_DOMAIN` is `FIREBASE_AUTH_DOMAIN`.
   - `VITE_FIREBASE_APP_ID` is `FIREBASE_APP_ID`.
   - `VITE_FIREBASE_PROJECT_ID` is `FIREBASE_PROJECT_ID`. For a deploy the script takes it from `GCP_PROJECT`.
   - `VITE_SITE_URL` is `CLIENT_URL`, which you already have.
   - `VITE_CONTACT_EMAIL` is `CONTACT_EMAIL`.
   - `VITE_OG_IMAGE` is `OG_IMAGE`. If you have your own picture in `public/og-image.jpg`, copy it to `hosting/og-image.jpg` and set `OG_IMAGE=/og-image.jpg` in `scripts/deploy.env`: Firebase Hosting serves it from there. Git ignores both files. With Docker alone, give the full address of a picture that is online.
   - `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` and `VITE_API_BASE_URL` are not needed.
5. If your Cloud Run service has another name or region, change both in `firebase.json`. There is one rewrite now.
6. Run `scripts/deploy.sh`. It takes a version instead of `server`, `web` or `all`, and without one it deploys the version in `package.json`. Cloud Run downloads the released image, so nothing is built on your computer.
   The script also replaces the Firestore rules of your project with `firestore.rules`, which refuses everybody but the server. If another app reads the same database directly, move it to a project of its own first.
7. Open the site. If a page is blank right after the update, reload it.
8. If you do not use `scripts/deploy.sh`, publish `firestore.rules` yourself in the Firebase console, under Firestore Database, Rules.

To go back, run `git checkout v0.8.1`, `npm install` and `npm install --prefix server`, put your old `.env` back in the root, and run its `scripts/deploy.sh`. Both versions work with the same data. The Firestore rules can stay closed, because 0.8.1 also reaches the database only through its server.

## 0.8.1

- Deleting a class level or event now warns before it opens restricted videos. The dialog says how many videos every approved user would then see, also in link previews, and you type the name to go ahead or merge instead.
- Renaming or merging a class level keeps students' access to its videos, and deleting one removes it from every user's access. After a merge, people allowed either level see the videos of both, and the dialog says so. Students who lost videos to an earlier rename do not get them back by themselves: open Manage users and set their class levels again.
- Manage moves lists each move with its dance, and renaming, merging or deleting a move changes only that dance. The audit log names the dance.
- An error while renaming, merging or deleting a dance, move or category no longer leaves some videos changed and others not.
- The video form has separate Class level and Event fields, so a video can have both, and editing a video that has both no longer drops the event. The form names what still blocks saving, such as a new event without a name or a move time it cannot read.
- A new sign-in gets the existing account with the same email address only when it comes from Google and the address is verified.
- Admins can no longer reject their own account.
- Deployers: the site no longer sets a one-year browser cache on scripts, styles and images, and a script the site does not have now gets a "not found" answer instead of the home page. Deploy 0.8.1 in full (`scripts/deploy.sh`, server and web) before moving to 0.9.0.

## 0.8.0

- The video is bigger on the video page. On a computer it fills the screen beside the moves list. On a phone held upright it runs edge to edge and stays at the top while you scroll the moves, so you can still see the video after tapping one further down.

## 0.7.0

- The video page has a Loop move button under the playback speeds. It replays the move playing now until it is turned off, and tapping another move in the list loops that one.

## 0.6.0

- The library and single video pages read the database far less often, so the site stays within Firestore's free daily reads. Deployers: `scripts/deploy.sh` now runs the server on one Cloud Run instance, applied on the next server deploy.
- The dance information button and its window are gone from the video page. They never worked without a Gemini key, and a key would have been readable in the site's public code.
- The server reaches Firestore through its Cloud Run service account and no longer needs a key file. Deployers: before deploying, give that account the Cloud Datastore User role; afterwards remove `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from the service, delete the old key, and run `gcloud auth application-default login` for local work.

## 0.5.2

- Sign-in is with Google only. The Facebook and Microsoft buttons are gone from the sign-in page.

## 0.5.1

- Link previews read the site URL from `VITE_SITE_URL` and the image from `VITE_OG_IMAGE` in `.env`. Without them, previews show the bundled `/og-default.png` and no URL. To keep a custom image, put it in `public/` and set `VITE_OG_IMAGE` to its path.
- The terms of service show the deletion request address from `VITE_CONTACT_EMAIL`. Without it, they ask people to contact the site administrator.
- `.firebaserc` is no longer in the repository. `scripts/deploy.sh` does not need it; to run the Firebase CLI by hand, copy `.firebaserc.example` to `.firebaserc` and put your project ID in it.

## 0.5.0

- An amber line beside the moves marks the move being taught and slides to the next one as the video plays. On wider screens the list scrolls to keep that move in view; on phones and tablets the page stays where you left it.
- Opening a video from the library moves and enlarges its thumbnail into the player, and Back to library fades between the pages. Browsers without view transitions open the page at once.
- Back to library shows while a video is still loading.
- The header stays in place when moving between pages on screens with a visible scrollbar.
- The video not found page has a Back to library button.
- On phones and tablets, the fields under More filters fade in when opened.
- Messages fade in when they appear and leave quicker than before.
- When Now fills a move's time, the time field flashes so the change is easy to see.
- With reduced motion turned on in the device settings, nothing slides or travels across the screen; fades and colour changes still show what changed.

## 0.4.2

- Deploy settings now come from `scripts/deploy.env` instead of the scripts themselves: copy `scripts/deploy.env.example` to `scripts/deploy.env` and fill it in before running `scripts/deploy.sh` or `scripts/billing-kill-switch/setup.sh`.

## 0.4.1

- The class date is the only date a video has: the edit panel no longer offers Date added, the sort options read Class date (newest) and Class date (oldest), and videos without a class date sort last.

## 0.4.0

- On a phone, a video's moves sit right under the player and scroll with the page, and its title is smaller. Tapping anywhere on a move's row plays the video from that move, and the magnifier at the end of the row lists the other videos with that move. Screen readers reach the video's title as the page heading before the moves.
- Playback speed offers 0.5x.
- Opening a video or another page starts at the top of the page.
- On a phone, the library opens with the search and the Dance filter. Category, Move and Sort sit behind More filters, which shows how many of them are in use, and Clear filters appears once a filter or the sort is changed.
- On a phone, the header fits on one row, with your name, email, language and Sign out in the account menu; admins keep the Library and Admin tabs in a row under it. On a computer the header shows your name, with your email when you point at it.
- The language switcher lists PT first.
- In English, Logout is now called Sign out.
- The library searches once you stop typing, and the results always match what is in the search box.
- The Move filter lists moves under their dance.
- Video cards show up to four moves and how many more there are, and their thumbnails are sharper. Screen readers read each card's title, details and moves, without repeating the title for the thumbnail.
- When no video matches the filters, the library offers to clear them. A student with no videos yet reads that teachers add the recordings after each class.
- Admins see the number of users waiting for approval on the Admin tab in the header, and screen readers read the count as users waiting for approval there and in the admin menu.
- An account waiting for approval now sees a page that says a teacher approves new accounts, with buttons to check again and to use another account; if the check fails, an error says so. A refused account is told to ask a teacher. Screen readers move to the message when it appears.
- The sign-in page speaks to students and teachers.
- The audit log no longer records a sign-out when an account that is waiting or refused chooses Use another account.
- Choosing Google or Microsoft at sign-in shows the account chooser, so another account can be picked.
- Error messages stay on screen for 10 seconds, and screen readers announce each message once.
- Date pickers, dropdown lists and scrollbars use their dark form throughout the site.
- The privacy policy and the terms of service keep their lines to a comfortable reading length.
- The dance information window no longer names the service behind it.
- Students see "Video unavailable" on a video whose YouTube link is missing, instead of a technical message.
- Teachers can take a move's time from the video while it plays: Now beside a move's time fills in the current time, and Add move at current time starts a new move there. This works when adding a video and when editing one.
- The add video form shows one player, which also reads the video's length, and the move list grows with the moves instead of scrolling inside a small box. Editing a video uses the player already on the page instead of a second copy.
- Once a video is added, its page opens.
- Adding a video goes by one name, Add video, in the header, the admin menu and the form.
- The options to add a new dance, class level, event or move no longer carry dashes.
- Deleting a dance that still has videos asks for the dance's name to be typed first, and offers to merge it into another dance instead, which keeps the videos.
- Rejecting a waiting user and revoking an approved user's access both ask for confirmation.
- Cancelling the add video form after typing anything asks before throwing the draft away.
- In Manage dances, Manage moves and Manage categories, Delete sits apart from Rename and Merge.
- On a phone, the admin pages are a row of tabs above the page instead of a six-row menu, and the current one is scrolled into view.
- On a phone, the users table scrolls sideways under a pinned actions column, so approving or rejecting someone no longer means scrolling to the far right, and emails stay on one line. The actions menu of the last rows opens in full instead of being cut off by the table.
- On a phone, the fields, category choices, column headers, row buttons and menu buttons on the admin pages are large enough to tap, and so are the page numbers under the library, the magnifier beside each move and the buttons in confirmation windows.
- Ctrl-click, Cmd-click or middle-click on a link opens it in a new tab.

## 0.3.1

- Amber now marks only the current selection and the main action: the current page in the library reads like a selected tab, the header upload button is a quiet outlined button, and hovering over cards and buttons brightens their border instead of turning it amber. Confirm dialogs and toasts share one width.

## 0.3.0

- Library cards, the video page and link previews lead with the video's YouTube title, and the library search matches it. After deploying the server, run `cd server && npx tsx scripts/backfill-youtube-titles.ts` once to add titles to the videos already saved.
- The upload form lists what is still needed before a video can be added, and each item jumps to its field. When YouTube does not report a video's length, it can be typed in.
- The audit log shows the newest 1000 events in a table you can search, filter by person, type and date, and sort by time. It loads when you open it instead of after every admin change.
- Manage users shows users as a table sortable by name, email, status and join date, with a count on each status tab. The search matches names as well as emails. The user list and the audit log use the full page width.

## 0.2.9

- The billing kill switch runs on a supported Node.js release.

## 0.2.8

- Spending above the monthly budget detaches billing from the project automatically.

## 0.2.7

- The deploy script re-authenticates with Firebase when the cached login has expired.

## 0.2.6

- One command deploys the server to Cloud Run and the site to Firebase Hosting.

## 0.2.5

- The privacy policy and the terms of service head their pages and sections in sentence case, like the rest of the site.

## 0.2.4

- Sign out and the language switch are reachable on a phone, and a long library name no longer pushes them off the masthead.
- Dialogs can be used from the keyboard: focus moves into them, stays inside while they are open, returns to where it came from, and Escape closes them.
- The library goes by one name, Dance Move Library, on every screen and in both languages.
- Labels and messages read the same way throughout, in sentence case and with the words the school uses for a dance and a move.
- Every icon-only button, filter field and video card now says what it is to a screen reader.
- Amber marks only what is active, selected, playing or primary, and delete buttons are outlined instead of filled.
- Video cards show the dance, the date and the length under the thumbnail instead of on top of it.
- The dance and category lists show placeholder rows while they load.

## 0.2.3

- The video page, the upload form and the whole admin area follow the new look, with the moves listed as a timestamp rail that marks the move playing now.
- Manage Dances and Manage Moves have their own icons instead of sharing one.
- Every admin button that saves, renames, merges or deletes shows that it is working until the change lands.
- The user list, the audit log and the video page show placeholder lines while they load.
- The privacy policy and the terms of service follow the reader's language.

## 0.2.2

- The video grid and the filter bar follow the new look, with one amber mark on the filters in use.
- A video card can now be opened with the keyboard.
- The grid shows placeholder cards while the library loads instead of a line of text.
- Each card shows the recording's length.

## 0.2.1

- Dialogs, menus, toasts, pagination and the video form fields follow the new look.
- The pagination buttons, the actions menu and the toast close button follow the reader's language.
- The dance information panel shows placeholder lines while it waits for an answer.

## 0.2.0

- The library has a new look: a warm dark base, the Archivo typeface and one amber colour for active and primary controls, applied so far to the sign-in page, the masthead, the footer and the legal pages.
- Styles ship with the build instead of being compiled in the browser, so pages no longer flash unstyled on load.
- Every control shows a visible outline when reached by keyboard.
- The footer links and copyright line follow the reader's language.
- The site description used on the page and in link previews describes the school's library.

## 0.1.7

- The library loads the tag list once instead of on every filter change.
- Missing video ids and thumbnails are described in the reader's language.

## 0.1.6

- Audit log entries name tag and category types in the reader's language.
- The admin footer shows the real app version.
- The upload and video screens are fully translated.

## 0.1.5

- Move timestamps read the same in the upload form and the edit screen.

## 0.1.4

- Approved users see the library again; users and the audit log load only on the admin screens.

## 0.1.3

- The audit log is fully translated for new entries.

## 0.1.2

- Shared video links preview public videos; restricted videos are no longer described to anonymous visitors.
- Pending users no longer see a broken library after reload.

## 0.1.1

- Category filtering in the library works.
- The list of class levels and events is no longer served to anonymous callers.

## 0.1.0

- Tag and category rename and delete work again from the admin screens.
