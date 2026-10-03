---
status: accepted
---
# Library filtering and Facets are computed in memory over the whole collection

The Video query module fetches every Video (kept in memory, see below) and applies the Filter, sort, Facets and paging in memory rather than pushing filters into Firestore queries. Firestore cannot express the Move filter, free-text search or cross-filtered Facets, and the collection is expected to stay in the hundreds. The ceiling is marked with a `ponytail:` comment in the module; if the collection grows to tens of thousands, precompute Facets.

The server now keeps the fetched set in memory for 15 minutes, because each load costs the reads of every Video and every Move: V + M reads, plus one for each Video with no Moves. With 100 Videos of 8 Moves each that is about 900 reads, and Firestore's free tier allows 50,000 a day. Every server write to Videos or Moves clears the cache, so the 15 minutes only bound how long writes from the title backfill script and edits in the Firestore console take to show. The cache lives in each instance, so `scripts/deploy.sh` caps the Cloud Run service at one instance; with two, a change made on one would stay hidden on the other for up to 15 minutes. This departs on purpose from keeping cross-request state in shared storage: one instance at Cloud Run's default concurrency serves a school library, and scaling out needs shared invalidation. If loads grow too costly, storing Moves as an array on the Video document cuts a load to V reads.
