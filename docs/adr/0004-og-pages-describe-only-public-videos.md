---
status: accepted
---
# Link previews describe only Public videos

The server fills OG tags into every page it sends, for link-preview crawlers. Crawlers are anonymous Viewers, so `/video/:id` runs the same visibility rule as the API: a Public video gets its real title, description and thumbnail; a Restricted or missing video gets the generic site tags. Previews of restricted content are given up on purpose rather than leaking it.
