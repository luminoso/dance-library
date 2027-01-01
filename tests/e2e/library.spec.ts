import { expect, test } from "./library.ts";
import { playerTime, pressPlay, skipTo } from "./youtube.ts";

// A Kizomba video of the demo data, with Vírgula at 0:31, Básico at 3:09, Saída at 5:46 and Estrela at 8:24.
const video = "/video/demo-video-28";
const outage = { status: 503, json: { message: "Firestore is down", code: "unavailable" } };
const gone = { status: 404, json: { message: "Video not found", code: "not_found" } };

test("filters survive a reload, and Back steps through them", async ({ open }) => {
  const page = await open("sofia");
  const cards = page.getByRole("article");
  await page.getByLabel("Dance", { exact: true }).selectOption("Kizomba");
  await expect(cards).toHaveCount(5);
  await page.getByLabel("Sort by").selectOption("Date (oldest)");
  await page.getByLabel("Search anything").fill("festival");

  const isFiltered = async () => {
    await expect(page.getByLabel("Search anything")).toHaveValue("festival");
    await expect(page.getByLabel("Dance", { exact: true })).toHaveValue("Kizomba");
    await expect(page.getByLabel("Sort by")).toHaveValue("date_asc");
    await expect(cards).toHaveCount(1);
    await expect(cards.getByRole("heading")).toHaveText("Kizomba: Festival de Primavera, sessão 6");
  };
  await isFiltered();
  await page.reload();
  await isFiltered();

  await page.goBack();
  await expect(page.getByLabel("Sort by")).toHaveValue("date_desc");
  await expect(page.getByLabel("Search anything")).toHaveValue("");
  await expect(page.getByLabel("Dance", { exact: true })).toHaveValue("Kizomba");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Dance", { exact: true })).toHaveValue("");
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Events" })).toBeFocused();
});

test("a link with a time opens the video at the move of that time", async ({ open }) => {
  const page = await open("sofia");
  await page.goto(`${video}?t=200`);
  const playing = page.getByRole("button", { name: /^Go to/ }).and(page.locator("[aria-current]"));
  await expect(playing).toHaveText(/Básico$/);
  await expect.poll(() => playerTime(page)).toBe(0);
  await pressPlay(page);
  await expect.poll(() => playerTime(page)).toBeGreaterThanOrEqual(200);
  await expect(playing).toHaveText(/Básico$/);
});

test("under a Move filter, a card opens the video at that move", async ({ open }) => {
  const page = await open("sofia");
  await page.getByLabel("Move", { exact: true }).selectOption("Estrela");
  await page.getByRole("link", { name: "Kizomba: Festival de Primavera, sessão 6" }).click();
  await expect(page.getByRole("button", { name: /^Go to.*Estrela$/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect.poll(() => playerTime(page)).toBe(0);
  await pressPlay(page);
  await expect.poll(() => playerTime(page)).toBeGreaterThanOrEqual(504);
});

test("a loop repeats the move until it is turned off", async ({ open }) => {
  const page = await open("sofia");
  await page.goto(video);
  await expect.poll(() => playerTime(page)).toBe(0);
  const loop = page.getByRole("button", { name: "Loop move" });
  await loop.click();
  await expect(page.getByText("00:31 to 03:09")).toBeVisible();
  await loop.click();

  const move = page.getByRole("button", { name: /^Go to.*Saída$/ });
  const next = page.getByRole("button", { name: /^Go to.*Estrela$/ });
  await move.click();
  await expect(move).toHaveAttribute("aria-current", "true");
  await loop.click();
  await expect(page.getByText("05:46 to 08:24")).toBeVisible();
  for (let round = 0; round < 2; round++) {
    await skipTo(page, 503.9);
    await expect.poll(() => playerTime(page)).toBeLessThan(400);
    expect(await playerTime(page)).toBeGreaterThanOrEqual(346);
    await expect(move).toHaveAttribute("aria-current", "true");
  }

  await loop.click();
  await skipTo(page, 503.9);
  await expect(next).toHaveAttribute("aria-current", "true");
});

test("an outage offers to try again, and does not say that the video is gone", async ({ open }) => {
  const page = await open("sofia", { expected: /status of 503 .*\/api\/(videos|events)/ });
  await page.route("**/api/events", (route) => route.fulfill(outage));
  await page.route("**/api/videos*/**", (route) => route.fulfill(outage));
  await page.route("**/api/videos?*", (route) => route.fulfill(outage));

  await page.goto(video);
  // The site asks again by itself before it says so.
  const notice = page.getByText("The library is not answering. Try again in a moment.");
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Video not found")).toHaveCount(0);
  await page.getByRole("link", { name: "Back to library" }).click();
  await expect(page.getByLabel("Search anything")).toBeVisible();
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/No events yet/)).toHaveCount(0);
  await page.getByRole("link", { name: "Classes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Classes" })).toBeVisible();
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/No videos found|Nothing here yet/)).toHaveCount(0);

  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("article").first()).toBeVisible();
});

test("a video that the person may not see is not found", async ({ open }) => {
  // For a class level that Rui is not allowed.
  const page = await open("rui", { expected: /status of 404 .*demo-video-3$/ });
  await page.goto("/video/demo-video-3");
  await expect(page.getByRole("heading", { name: "Video not found" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
});

test("a video that is gone does not stay on the page because it was opened before", async ({
  open,
}) => {
  const page = await open("sofia", { expected: /status of 404 .*demo-video-28$/ });
  await page.goto(video);
  const move = page.getByRole("button", { name: /^Go to/ });
  await expect(move.first()).toBeVisible();
  await page.getByRole("link", { name: "Back to library" }).click();
  await page.route("**/api/videos/demo-video-28", (route) => route.fulfill(gone));
  await page.clock.setFixedTime(Date.now() + 2 * 60_000);
  await page.getByLabel("Move", { exact: true }).selectOption("Estrela");
  await page.getByRole("link", { name: "Kizomba: Festival de Primavera, sessão 6" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Video not found" })).toBeAttached();
  await expect(move).toHaveCount(0);
  await expect(page.getByTitle("YouTube video player")).toHaveCount(0);
});

test("a video that is gone while somebody edits it keeps the draft until the editor closes", async ({
  open,
}) => {
  const page = await open("ana", { expected: /status of 40[49] .*demo-video-28$/ });
  await page.goto(video);
  await page.getByRole("button", { name: "Edit video" }).click();
  const description = page.getByLabel("Description (optional)");
  await description.fill("Ainda por guardar");
  await page.route("**/api/videos/demo-video-28", (route) =>
    route.fulfill(
      route.request().method() === "PUT"
        ? { status: 409, json: { message: "Changed", code: "changed" } }
        : gone,
    ),
  );
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("button", { name: "Load the new version" }).click();
  await expect(page.getByText("This is no longer in the library.", { exact: false })).toBeVisible();
  await expect(description).toHaveValue("Ainda por guardar");

  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Video not found" })).toBeAttached();
  await expect(page.getByRole("button", { name: "Edit video" })).toHaveCount(0);
});

test("on a phone everything fits, and the player stays in sight above the moves", async ({
  open,
}) => {
  const page = await open("ana", {
    viewport: { width: 390, height: 600 },
    isMobile: true,
    hasTouch: true,
  });
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      page.url(),
    ).toBeLessThanOrEqual(0);

  await expect(page.getByRole("article").first()).toBeVisible();
  await fits();
  await page.goto("/?view=all");
  await expect(page.getByRole("heading", { level: 1, name: "All videos" })).toBeVisible();
  await expect(page.getByRole("article").first()).toBeVisible();
  await fits();
  await expect(page.getByLabel("Category")).toBeHidden();
  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByLabel("Sort by").selectOption("Duration (longest)");
  await page.getByRole("button", { name: "Fewer filters" }).click();
  await expect(page.getByLabel("Category")).toBeHidden();
  await expect(page.getByRole("button", { name: "More filters (1)" })).toBeVisible();

  await page.getByRole("button", { name: "Your account" }).click();
  const account = page.getByRole("dialog", { name: "Your account" });
  await expect(account.getByText("ana@example.com")).toBeVisible();
  await expect(account.getByRole("button", { name: "Sign out" })).toBeVisible();

  for (const path of ["upload", "manage-moves", "manage-users", "stats", "audit-log"]) {
    await page.goto(`/admin/${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Loading...")).toHaveCount(0);
    await fits();
  }

  await page.goto(video);
  await expect.poll(() => playerTime(page)).toBe(0);
  await fits();
  await page.getByText("Kizomba: Festival de Primavera, sessão 6").last().scrollIntoViewIfNeeded();
  await expect(page.getByText("Back to library")).not.toBeInViewport();
  await expect(page.getByTitle("YouTube video player")).toBeInViewport({ ratio: 1 });
});

test("with a phone on its side, a tap on a move brings the player back", async ({ open }) => {
  const page = await open("sofia", {
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  await page.goto(video);
  const move = page.getByRole("button", { name: /^Go to.*Estrela$/ });
  await move.scrollIntoViewIfNeeded();
  const player = page.getByTitle("YouTube video player");
  await expect(player).not.toBeInViewport();
  await move.click();
  await expect(player).toBeInViewport({ ratio: 0.99 });
});
