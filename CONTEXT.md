# Dance video gallery

A members-only gallery of YouTube dance event and class recordings, tagged by dance and by the moves taught, with per-user access to restricted content.

## Language

### Content

**Video**:
A YouTube recording of one dance event or class, tagged with one Dance and any number of Moves.
_Avoid_: movie, clip, item

**Title**:
The YouTube title of a Video, read from YouTube when the Video is saved. Shown before the Dance on library cards, the video page and link previews.
_Avoid_: name, heading

**Dance**:
The style a Video belongs to (for example Salsa). A Dance is one kind of Tag.
_Avoid_: dance type, dance name

**Move**:
A named step taught in a Video, placed at a timestamp, belonging to a Dance. A Move is one kind of Tag.
_Avoid_: step, figure

**Tag**:
A Dance or Move name shared across Videos. A Dance can be renamed, merged and deleted for every Video at once, a Move for every Video of its Dance.

**Category**:
A Video's context: its Event or its Class level, rarely both. A Video with neither is Public.
_Avoid_: context, type

**Class level**:
The teaching level of a class Video (for example Beginner).

**Event**:
The named event a Video was recorded at. Open to every approved User. Its date is that of its newest dated Video, and it belongs to that year.

**Taxonomy**:
Every Tag and Category currently used by at least one Video.

**Draft**:
The in-progress form state for creating or editing a Video before it is saved.

### Access

**User**:
An account with a Status and a Role.
_Avoid_: member, account

**Status**:
Where a User sits in approval: pending, approved or rejected. Only approved Users see any content.

**Role**:
What an approved User may administer: user or admin.

**Access**:
An approved User's list of allowed Class levels.
_Avoid_: permissions

**Viewer**:
Whoever is looking at content right now: an approved User with their Access, or an anonymous visitor such as a link-preview crawler.

**Public video**:
A Video with no Category. Visible to every approved User and described to anonymous Viewers.

**Restricted video**:
A Video with a Class level or an Event, described to no anonymous Viewer. With an Event it is visible to every approved User, whatever its Class level. With only a Class level it is visible when the Viewer's Access covers that level.

### Library

**Library**:
The Videos a Viewer may see, narrowed by their Filter and shown a page at a time.
_Avoid_: gallery, list, feed

**Filter**:
The Viewer's current query over the Library: free text, Dance, Move, Category and sort order.

**Facets**:
The Taxonomy with a count per option, computed under every part of the Filter except the option's own dimension.
_Avoid_: filter options, counts

### Administration

**Audit event**:
A record that a User did something notable: an event kind plus the operands needed to describe it, rendered into the reader's language when shown.
_Avoid_: audit log entry, action string, log line

**Statistics**:
The Views and Visits of the Library, and who comes most. They hold a number of Views, a number of Visits and the last day of each User, and never which Videos somebody viewed.
_Avoid_: analytics, tracking

**View**:
An approved User who is not an admin played a Video for 10 seconds, or all of a shorter one. Counted once for each User, Video and day, as far as the Library can tell: after a restart of the server, a second device counts again.
_Avoid_: hit, play

**Visit**:
An approved User who is not an admin opened the Library on a day. Counted once for each User and day.
_Avoid_: session, hit

**Day**:
In the Statistics, a day in UTC, for the server and the browser alike.
