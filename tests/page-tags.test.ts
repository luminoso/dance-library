import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { describeVideo, escapeHtml, fillPage, SITE_DESCRIPTION } from "../server/page-tags.ts";
import type { Video } from "../shared/types.ts";

const video = (overrides: Partial<Video> = {}): Video => ({
  id: "v1",
  youtubeVideoId: "abcdefghijk",
  danceName: "Salsa",
  videoLength: 600,
  numberOfMoves: 2,
  moves: [],
  uploadedBy: "u1",
  createdAt: "2026-03-04T10:15:00.000Z",
  updatedAt: "2026-03-04T10:15:00.000Z",
  ...overrides,
});

const escapeRows: [string, string][] = [
  ['a "quoted" attribute', "a &quot;quoted&quot; attribute"],
  ["<script>alert(1)</script>", "&lt;script&gt;alert(1)&lt;/script&gt;"],
  ["Rock & Roll", "Rock &amp; Roll"],
  ["it's fine", "it&#039;s fine"],
];

for (const [raw, expected] of escapeRows) {
  test(`escapes ${raw}`, () => {
    assert.equal(escapeHtml(raw), expected);
  });
}

test("the ampersand is escaped before the entities it introduces", () => {
  assert.equal(escapeHtml("&lt;"), "&amp;lt;");
});

test("a long description is truncated to 200 characters", () => {
  const { description } = describeVideo(
    video({ description: "x".repeat(500) }),
    "https://example.test",
  );
  assert.equal(description.length, 200);
  assert.ok(description.endsWith("..."));
});

test("a description of exactly 200 characters is kept whole", () => {
  const { description } = describeVideo(
    video({ description: "x".repeat(200) }),
    "https://example.test",
  );
  assert.equal(description, "x".repeat(200));
});

test("a video with no description falls back to the site sentence", () => {
  assert.equal(
    describeVideo(video({ description: "" }), "https://example.test").description,
    "Vídeo de dança da Dance Move Library",
  );
});

test("the page title is the YouTube title when the video has one", () => {
  assert.equal(
    describeVideo(video({ title: "Salsa social" }), "https://example.test").title,
    "Salsa social - Dance Move Library",
  );
});

test("the tags carry the video title, url and thumbnail", () => {
  const tags = describeVideo(video(), "https://example.test");
  assert.equal(tags.title, "Salsa - Dance Move Library");
  assert.equal(tags.url, "https://example.test/video/v1");
  assert.equal(tags.image, "https://img.youtube.com/vi/abcdefghijk/maxresdefault.jpg");
});

const tags = describeVideo(
  video({ title: `Rock & "roll" $& $1 <b>`, description: "</title><script>alert(1)</script>" }),
  "https://example.test",
);

test("the tags fill the space between the comments and nothing else", () => {
  const html = "<head><!--page-tags--><title>Old</title><!--/page-tags--></head><body></body>";
  const page = fillPage(html, tags);
  assert.match(page, /^<head><!--page-tags-->/);
  assert.match(page, /<!--\/page-tags--><\/head><body><\/body>$/);
  assert.ok(!page.includes("Old"));
  assert.ok(
    page.includes(
      "<title>Rock &amp; &quot;roll&quot; $&amp; $1 &lt;b&gt; - Dance Move Library</title>",
    ),
  );
  assert.ok(!page.includes("<script>"));
  assert.ok(page.includes('<meta property="og:locale" content="pt_PT" />'));
});

test("index.html is in Portuguese and describes the site as the server does", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /<html lang="pt-PT">/);
  assert.ok(html.includes(`content="${SITE_DESCRIPTION}"`));
});

test("a page can be filled again", () => {
  const html = "<!--page-tags--><!--/page-tags-->";
  assert.equal(fillPage(fillPage(html, tags), tags), fillPage(html, tags));
});

test("index.html has the comments exactly once, and no inline script or style element", () => {
  const html = readFileSync("index.html", "utf8");
  assert.equal(html.split("<!--page-tags-->").length, 2);
  assert.equal(html.split("<!--/page-tags-->").length, 2);
  assert.doesNotMatch(html, /<style|<script(?![^>]* src=)/);
});
