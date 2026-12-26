import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { fetchYoutubeTitle, needsTitle } from "../server/youtube-title.ts";

const stubFetch = (t: TestContext, respond: () => Promise<Response>) => {
  t.mock.method(console, "debug", () => {});
  return t.mock.method(globalThis, "fetch", respond);
};

test("the title comes from the oEmbed response, trimmed", async (t) => {
  const fetch = stubFetch(t, async () => Response.json({ title: "  Samba class, week 3 " }));
  assert.equal(await fetchYoutubeTitle("abcdefghijk"), "Samba class, week 3");
  const url = new URL(String(fetch.mock.calls[0]!.arguments[0]));
  assert.equal(url.origin + url.pathname, "https://www.youtube.com/oembed");
  assert.equal(url.searchParams.get("url"), "https://www.youtube.com/watch?v=abcdefghijk");
  assert.equal(url.searchParams.get("format"), "json");
});

const failures: [string, () => Promise<Response>][] = [
  ["a private video (401)", async () => new Response("Unauthorized", { status: 401 })],
  [
    "a thrown error",
    async () => {
      throw new Error("network down");
    },
  ],
  ["a body that is not JSON", async () => new Response("<html></html>", { status: 200 })],
  ["a response without a title", async () => Response.json({ author_name: "School" })],
  ["a title that is not a string", async () => Response.json({ title: 42 })],
  ["a blank title", async () => Response.json({ title: "   " })],
];

for (const [name, respond] of failures) {
  test(`an empty title for ${name}`, async (t) => {
    stubFetch(t, respond);
    assert.equal(await fetchYoutubeTitle("abcdefghijk"), "");
  });
}

test("an edit refetches the title for a new video or a missing title only", () => {
  assert.equal(
    needsTitle({ youtube_video_id: "abcdefghijk", youtube_title: "Samba" }, "bcdefghijkl"),
    true,
  );
  assert.equal(
    needsTitle({ youtube_video_id: "abcdefghijk", youtube_title: "Samba" }, "abcdefghijk"),
    false,
  );
  assert.equal(needsTitle({ youtube_video_id: "abcdefghijk" }, "abcdefghijk"), true);
});
