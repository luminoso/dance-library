import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Hono, type Context } from "hono";
import type { Settings } from "./env.ts";
import { Refusal, within } from "./http.ts";
import {
  describeVideo,
  fillPage,
  SITE_DESCRIPTION,
  SITE_TITLE,
  type PageTags,
} from "./page-tags.ts";
import type { VideoStore } from "./videos.ts";

/** The built website. Every address that is not a file answers its one page, which finds its own way from there. */
export function pageRoutes(dist: string, { clientUrl, ogImage }: Settings, store: VideoStore) {
  const index = join(dist, "index.html");

  const page = (c: Context, tags?: PageTags) => {
    if (!existsSync(index)) throw new Refusal(503, "unavailable", "Run npm run build first");
    c.header("Cache-Control", "no-cache");
    return c.html(
      fillPage(
        readFileSync(index, "utf8"),
        tags ?? {
          title: SITE_TITLE,
          description: SITE_DESCRIPTION,
          image: ogImage,
          url: clientUrl + c.req.path,
        },
      ),
    );
  };

  return (
    new Hono()
      .use(
        "/assets/*",
        serveStatic({
          root: dist,
          // Their names change with their contents.
          onFound: (_, c) => c.header("Cache-Control", "public, max-age=31536000, immutable"),
        }),
      )
      .get("/assets/*", (c) => c.notFound())
      // Before the files, which would answer index.html as it was built.
      .get("/", (c) => page(c))
      .get("/index.html", (c) => page(c))
      .get("/video/:id", async (c) => {
        // Read as nobody, so a restricted video looks like a missing one (docs/adr/0004).
        const video = await within(store.read(null, c.req.param("id"))).catch((error: Error) => {
          // The page itself still works and offers to try again.
          const message = "Page tags left out: the library could not be read";
          console.error(JSON.stringify({ severity: "ERROR", message, error: error.stack }));
        });
        return page(c, video ? describeVideo(video, clientUrl) : undefined);
      })
      .get(
        "*",
        serveStatic({ root: dist, onFound: (_, c) => c.header("Cache-Control", "no-cache") }),
      )
      .get("*", (c) => page(c))
  );
}
