---
status: superseded by ADR-0006
---
# No shared route table between client and server

Since 0.9.0 both sides are one package and share their types in `shared/types.ts`. What follows is how it was before.

The path `/video/:id` is spelled in the client matcher, the Express mount, the hosting rewrite and the OG page handler. A single route table would need a shared package or build step because the server's `rootDir` is `server/src` and cannot import root files. For three path strings that fails the deletion test, so each side names its own constants and the hosting rewrite stays hand-maintained. Revisit if the route count grows past a handful.
