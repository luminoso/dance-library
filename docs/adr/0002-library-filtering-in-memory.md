---
status: accepted
---
# Library filtering and Facets are computed in memory over the whole collection

The Video query module fetches every Video once per request and applies the Filter, sort, Facets and paging in memory rather than pushing filters into Firestore queries. Firestore cannot express the Move filter, free-text search or cross-filtered Facets, and the collection is expected to stay in the hundreds. The ceiling is marked with a `ponytail:` comment in the module; if the collection grows to tens of thousands, cache the fetched set or precompute Facets.
