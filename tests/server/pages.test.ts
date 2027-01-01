import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { addVideo, openLibrary, unreachable, type Library } from "./library.ts";

const page = async (library: Library, path: string) => {
  const response = await library.request(path);
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get("Cache-Control"), "no-cache");
  assert.match(response.headers.get("Content-Type")!, /^text\/html/);
  return response.text();
};
const meta = (html: string, name: string) =>
  new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];

test("a public video describes itself, escaped", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", {
    youtube_title: '"><script>alert(1)</script> $&',
    description: "Copa & more",
  });
  const html = await page(library, "/video/v1");
  assert.equal(meta(html, "description"), "Copa &amp; more");
  assert.equal(meta(html, "og:type"), "video.other");
  assert.equal(meta(html, "og:url"), "https://library.example.com/video/v1");
  assert.equal(meta(html, "og:image"), "https://img.youtube.com/vi/aqz-KE-bpKQ/maxresdefault.jpg");
  const title = "&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; $&amp; - Dance Move Library";
  assert.equal(meta(html, "og:title"), title);
  assert.ok(html.includes(`<title>${title}</title>`));
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<div id="root">/);
});

test("a restricted video, a missing one and one that cannot be read show only the site", async () => {
  const library = openLibrary();
  await addVideo(library, "class", { class_level: "Beginner", description: "Secret" });
  await addVideo(library, "event", { event: "Congress", dance_name: "Secret" });
  const [restricted, ...others] = [
    ["class", library],
    ["event", library],
    ["missing", library],
    ["a%2Fb", library],
    ["down", openLibrary({ broken: unreachable() })],
  ].map(async ([id, from]) =>
    (await page(from as Library, `/video/${id as string}`)).replaceAll(
      `/video/${id as string}`,
      "",
    ),
  );
  const html = await restricted!;
  assert.doesNotMatch(html, /Secret|Title class|youtube/);
  assert.equal(meta(html, "og:title"), "Dance Move Library");
  assert.equal(meta(html, "og:image"), "https://library.example.com/og-default.png");
  for (const other of others) assert.equal(await other, html);
});

test("every other address answers the page, built from CLIENT_URL and not from the request", async () => {
  const OG_IMAGE = "https://cdn.example.com/school.jpg";
  const library = openLibrary({ env: { OG_IMAGE } });
  for (const path of ["/", "/index.html", "/admin/users", "/privacy", "/video", "/video/a/b"]) {
    const response = await library.request(path, {
      headers: { "X-Forwarded-Host": "evil.example", Host: "evil.example" },
    });
    const html = await response.text();
    assert.equal(response.status, 200, path);
    assert.equal(html.split("<title>").length, 2, path);
    assert.equal(meta(html, "og:url"), `https://library.example.com${path}`);
    assert.equal(meta(html, "og:image"), OG_IMAGE);
    assert.doesNotMatch(html, /evil/);
  }
  const quoted = await page(library, '/x"><script>');
  assert.doesNotMatch(quoted, /<script>/);
});

test("assets are kept for a year, and a missing one is a 404 that nobody keeps", async () => {
  const library = openLibrary();
  const asset = await library.request("/assets/app-abc123.js", {
    headers: { "Accept-Encoding": "gzip" },
  });
  assert.equal(asset.status, 200);
  assert.equal(asset.headers.get("Cache-Control"), "public, max-age=31536000, immutable");
  assert.match(asset.headers.get("Content-Type")!, /javascript/);
  assert.equal(asset.headers.get("Content-Encoding"), "gzip");

  for (const path of ["/assets", "/assets/", "/assets/app-old.js"]) {
    const { status, headers } = await library.request(path);
    assert.equal(status, 404, path);
    assert.equal(headers.get("Cache-Control"), "no-store", path);
  }
  const icon = await library.request("/favicon.svg");
  assert.equal(await icon.text(), "<svg></svg>");
  assert.match(icon.headers.get("Content-Type")!, /^image\/svg/);
  const post = await library.request("/video/v1", { method: "POST" });
  assert.equal(post.status, 404);
});

test("nothing outside the built folder is served", async () => {
  const folder = mkdtempSync(join(tmpdir(), "dance-library-outside-"));
  const dist = join(folder, "dist");
  mkdirSync(join(dist, "assets"), { recursive: true });
  cpSync("index.html", join(dist, "index.html"));
  writeFileSync(join(folder, "outside.txt"), "not for the website");
  const library = openLibrary({ dist });
  for (const path of [
    "/..%2foutside.txt",
    "/%2e%2e/outside.txt",
    "/assets/..%2f..%2foutside.txt",
  ]) {
    const response = await library.request(path);
    assert.doesNotMatch(await response.text(), /not for the website/, path);
  }
});

test("every answer carries the security headers", async () => {
  const AUTH_EMULATOR_PUBLIC_URL = "http://localhost:9099";
  const library = openLibrary({ env: { AUTH_EMULATOR_PUBLIC_URL } });
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://apis.google.com https://www.youtube.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https://i.ytimg.com https://img.youtube.com",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://www.google.com/images/cleardot.gif http://localhost:9099",
    "frame-src https://demo.firebaseapp.com https://www.youtube.com http://localhost:9099",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  for (const path of ["/", "/api/config", "/api/users", "/assets/missing.js", "/health"]) {
    const { headers } = await library.request(path);
    assert.equal(headers.get("Content-Security-Policy"), policy, path);
    assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
    assert.equal(headers.get("Cross-Origin-Opener-Policy"), "same-origin-allow-popups");
    assert.equal(headers.get("X-Frame-Options"), "DENY");
    assert.equal(headers.get("Strict-Transport-Security"), null);
    assert.equal(headers.get("Access-Control-Allow-Origin"), null);
  }
});

test("without a build the page says so, and the API still answers", async () => {
  const library = openLibrary({ dist: "/nowhere" });
  assert.equal((await library.request("/")).status, 503);
  assert.equal((await library.call("GET", "/api/config")).status, 200);
});
