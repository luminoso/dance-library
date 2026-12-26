---
status: accepted
---
# Events are for every approved user

The library was built around classes: its front page listed every video, and an admin had to give each user access to events with a setting of their own. The people who use it care more about the events, and the school wants everybody to see them. So a Video with an Event is visible to every approved User, `has_event_access` no longer decides anything, and the front page shows the events, year by year, with the classes on a tab beside them. Class levels still limit who sees class videos.

A Video with both an Event and a Class level follows the Event. A teacher who wants one recording to stay with its class leaves the event off. An Event still keeps a Video from being Public, so link previews describe nothing of it (ADR-0004), and deleting the last Category of a Video still asks first.

This gives up hiding an event from some members: there is no private event any more, and a new kind of access would be needed to have one. User documents from before 0.10 keep their `has_event_access`, which nothing reads or writes, so 0.9.1 still works for somebody who goes back to it. There, accounts made since then have no access to events until an admin gives it.

Events are not stored on their own. Their cards are computed from the cached list of videos (ADR-0002), and an event's date, picture and dances come from its videos. The front page has no pages of its own, which is enough for about 200 events.
