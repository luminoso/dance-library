---
status: accepted
---
# Link previews describe only Public videos

The `/video/:id` page exists to give link-preview crawlers OG tags. Crawlers are anonymous Viewers, so the page runs the same visibility rule as the API: a Public video gets its real title, description and thumbnail; a Restricted video gets the generic site tags. Previews of restricted content are given up on purpose rather than leaking it.
