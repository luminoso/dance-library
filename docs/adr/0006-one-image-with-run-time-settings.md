---
status: accepted
---
# One image, set up at run time, is what every installation runs

The website used to be built on the deployer's computer with its settings compiled in, and the server was built apart from it by Cloud Run. So nobody ran what had been tested, and no two installations could share a build. Now there is one image. It serves the website and its API on one origin. The server reads its settings when it starts, stops with a list if one is missing, and gives the browser its part through `GET /api/config`.

GitHub Actions publishes the image for each version tag after the tests pass. Compose and Cloud Run both run it. `scripts/deploy.sh` only names a version. Firebase Hosting stays in front for the address, the certificate and its cache, with one rewrite that sends everything to the service. The price is that pages come from Cloud Run instead of Hosting, so the first visit after a quiet spell waits for an instance to start.

One package also ends the split that ADR-0001 worked around: `shared/types.ts` holds the types that go over the wire, and both sides import it. Lint keeps `src/` and `server/` from importing each other.
