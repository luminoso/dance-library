---
status: accepted
---
# Statistics count views, and never keep who watched what

Admins want to know how much the library is used. The audit log records changes, so it cannot say. The usual answer is a row for each view, with the person and the video, and every number is then a query. Those rows are also a history of what each student watched, and no question the admins have needs it.

So the server only adds to counters. `daily_stats/{day}` holds the views and visits of a UTC day and the views of each video on it, without any user. The user document holds `view_count`, `visit_count` and `last_visit_day`, without any video. No log line or audit event joins the two: the errors of Firestore can name a user, so only their code is logged, and the video of a view travels in the body of the request, because hosts such as Cloud Run log its address. Opening the page of a video still leaves its address in such a log, with an IP address and no name, as it did before. Admins are not counted, and no outside service is involved.

This gives up three things on purpose:

- A person's numbers count from the start. There is none for a month, because that would need the history.
- One view for each person, video and day is best effort. The browser remembers the videos it has counted that day, and so does the server, in memory and only for that day (one instance, ADR-0002). After a restart of the server, a second device counts again. Visits do not have this gap, because the last day is stored.
- A deleted video stays in the totals and is on no list.

Counters can still point at somebody when there are few people. On a day with one visitor, whoever opens the raw database can put that day's videos beside the one person whose last visit it was. The API and the page therefore give views by video for 30 days at the least, never for a day. In a period with a single active person even that says what they watched, and an admin who reloads the page at the right moment can see the number of one person and of one video rise together. Firestore's own data access logs and point-in-time recovery, both off unless somebody turns them on, record the writes themselves and would give the history away.

The statistics read a document for each day of the period and one for each user, about 400 reads for a year at a small school. A view costs two writes, and so does the first visit of a person in a day. All of it fits the free tier.
