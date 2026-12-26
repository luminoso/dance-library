---
status: accepted
---
# Tests run on the Firebase emulators, and Firestore stays the only database

Who sees which video depends on transactions, stored shapes from old versions and Google's sign-in tokens. A fake of Firestore would only repeat what we believe about those, so the server tests, the browser tests, the demo and the check of the image all run on the Auth and Firestore emulators with invented data. That costs Java and some seconds per run. Rules without a database, such as visibility and filtering, keep plain unit tests.

The server refuses emulators unless both are set and the project ID starts with `demo-`. On the Auth emulator anybody can sign in as anybody, so it must never guard real data.

A second database, such as SQLite for people who run the image at home, was considered and left out. Sign-in needs Firebase anyway, and the free plan holds a school's library. Two databases would mean two sets of transactions to keep correct where a mistake shows a restricted video.
