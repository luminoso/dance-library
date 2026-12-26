# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students and teachers of a dance school, in equal measure.

- Students rewatch class and event recordings to practise the moves they were taught. They mostly watch on a phone, at home or in the practice room, often with the phone propped up while they dance.
- Teachers are the admins. They upload YouTube recordings, tag each one with its dance, moves and timestamps, decide who sees which class level, and use the library as their own archive of what was taught at each level.

## Product Purpose

Dance Move Library turns the school's YouTube recordings into a searchable archive of what was taught. A student finds the class or event, filters by dance or move, and jumps to the timestamp where a move is shown. Success is a student finding the move they need in a few taps and practising from it, and a teacher being able to upload and tag a recording without help.

## Positioning

Private to the school. YouTube holds the videos; this library adds what YouTube lacks for a dance class: dance and move tags, timestamped moves, and access per class level, so each student sees the recordings for the classes they attend.

## Operating Context

- Sign in with Google. New accounts wait for an admin to approve them.
- Access: an approved user sees public videos plus the class levels they are allowed and, if granted, event videos. Admins see everything.
- Admin work: uploading and tagging videos, keeping dance, move and category names tidy (rename, merge, delete), approving users and setting their access, and reading the audit log.
- Shared video links show a preview only for public videos.

## Capabilities and Constraints

- One Docker image with a React website and its server, on Cloud Run behind Firebase Hosting or on any machine with Docker. Firestore for data, Firebase Authentication for sign-in. Videos are YouTube embeds; the library never hosts video files.
- Interface in Portuguese (pt-PT, primary) and English. All UI copy exists in both.
- Domain terms are fixed in CONTEXT.md (Video, Title, Dance, Move, Category, Class level, Event, User, Access, Audit event). UI copy uses them.
- Runs on a small monthly budget with a billing kill switch, so features must stay within free-tier reads and avoid paid APIs by default.
- Undecided: the school's public name as it should appear in the product.

## Brand Commitments

- Product name: Dance Move Library, in both languages.
- Voice: plain, direct, sentence case, no em dashes. European Portuguese, never Brazilian.

## Evidence on Hand

- Real recordings of the school's classes and events on YouTube, rehearsals included, tagged in the live library.
- No testimonials, logos, photos or school identity assets are in the repository. Future work must not invent them.

## Product Principles

1. The moment that matters is a student, phone in hand, finding a move and seeing it at the right second.
2. Teachers' time is short: uploading and tagging must never leave them guessing what is missing.
3. Access is part of the product: a student sees exactly what their classes allow, nothing more and nothing less.
4. Portuguese first; English must never lag behind it.
