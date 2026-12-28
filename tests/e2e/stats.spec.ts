import type { Page } from "@playwright/test";
import { expect, test } from "./library.ts";
import { playerTime, pressPlay } from "./youtube.ts";

const video = "/video/demo-video-28";
const title = "Kizomba: Festival de Primavera, sessão 6";

/** What the page says of the last 30 days. Every test shares the library, so only the difference between two counts. */
async function read(admin: Page) {
  await admin.goto("/admin/stats");
  const numbers = admin.getByRole("definition");
  await expect(numbers).toHaveCount(3);
  const row = admin.getByRole("row", { name: title });
  const views = (await row.count()) ? await row.getByRole("cell").last().textContent() : 0;
  return { total: Number(await numbers.first().textContent()), views: Number(views) };
}

/** Plays the video from the start for some seconds, on a clock that does not wait for them. */
async function play(page: Page, seconds: number) {
  await expect.poll(() => playerTime(page)).toBe(0);
  await pressPlay(page);
  await page.clock.runFor(seconds * 1000);
}

test("a video counts after 10 seconds, and not again in a second tab or after a reload", async ({
  open,
}) => {
  const admin = await open("ana");
  const before = await read(admin);

  const page = await open("rui");
  const reports: (string | null)[] = [];
  page.context().on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/videos/view") reports.push(request.postData());
  });
  await page.clock.install();
  await page.goto(video);
  await play(page, 8);
  expect(reports).toEqual([]);
  const answered = page.waitForResponse("**/api/videos/view");
  await page.clock.runFor(5000);
  expect((await answered).status()).toBe(200);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("countedViews")))
    .toContain("demo-video-28");
  expect(await read(admin)).toEqual({ total: before.total + 1, views: before.views + 1 });

  const second = await open("rui", { beside: page });
  await second.clock.install();
  await second.goto(video);
  await play(second, 15);
  await page.reload();
  await play(page, 15);
  // The next video does count, so the page was not simply too slow to report.
  const next = page.waitForResponse("**/api/videos/view");
  await page.goto("/video/demo-video-31");
  await play(page, 15);
  await next;
  expect(reports).toEqual([
    JSON.stringify({ videoId: "demo-video-28" }),
    JSON.stringify({ videoId: "demo-video-31" }),
  ]);
  expect(await read(admin)).toEqual({ total: before.total + 2, views: before.views + 1 });
});

test("a video opened from the list below another one counts too", async ({ open }) => {
  const page = await open("sofia");
  await page.clock.install();
  await page.goto("/video/demo-video-33");
  const first = page.waitForRequest("**/api/videos/view");
  await play(page, 15);
  expect((await first).postDataJSON()).toEqual({ videoId: "demo-video-33" });

  await page.getByRole("article").getByRole("link").first().click();
  await expect(page).toHaveURL(/demo-video-34$/);
  const second = page.waitForRequest("**/api/videos/view");
  await play(page, 15);
  expect((await second).postDataJSON()).toEqual({ videoId: "demo-video-34" });
});

test("a video that an admin plays is not reported", async ({ open }) => {
  const page = await open("ana");
  let reports = 0;
  await page.route("**/api/videos/view", (route) => {
    reports++;
    return route.continue();
  });
  await page.clock.install();
  await page.goto(video);
  await play(page, 15);
  await expect.poll(() => playerTime(page)).toBeGreaterThanOrEqual(15);
  expect(reports).toBe(0);
});

test("the period is in the address, and the numbers open with the keyboard", async ({ open }) => {
  const page = await open("ana");
  await page.getByRole("link", { name: /^Admin/ }).click();
  await page.getByRole("link", { name: "Statistics" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Statistics" })).toBeVisible();
  await expect(page.getByText(/Counting started on \d+ \w+ \d{4}\./)).toBeVisible();
  const periods = page.getByRole("navigation", { name: "Period" });
  await expect(periods.locator("[aria-current]")).toHaveText("30 days");
  const people = page.getByRole("table").last();
  await expect(people.getByRole("row", { name: /^Rui Matos/ })).toBeVisible();
  // Admins, and people who are still waiting, are on no list.
  await expect(people.getByRole("row", { name: /Ana Duarte|Inês Prata/ })).toHaveCount(0);

  await periods.getByRole("link", { name: "30 days" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?period=12m$/);
  await expect(periods.locator("[aria-current]")).toHaveText("12 months");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show the numbers" })).toBeFocused();
  await page.keyboard.press("Enter");
  const numbers = page.getByRole("table", { name: "Views over time" });
  await expect(numbers.getByRole("row")).toHaveCount(13);

  await page.reload();
  await expect(periods.locator("[aria-current]")).toHaveText("12 months");
  await page.goBack();
  await expect(periods.locator("[aria-current]")).toHaveText("30 days");
});

test("before anything is counted the page says so, and an outage offers to try again", async ({
  open,
}) => {
  const page = await open("ana", { expected: /status of 503 .*\/api\/stats/ });
  const nothing = { views: 0, visits: 0, activePeople: 0 };
  await page.route("**/api/stats?*", (route) =>
    route.fulfill({ json: { totals: nothing, buckets: [], videos: [], events: [], people: [] } }),
  );
  await page.goto("/admin/stats");
  await expect(page.getByRole("heading", { name: "No statistics yet" })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);

  await page.unrouteAll();
  await page.route("**/api/stats?*", (route) =>
    route.fulfill({ status: 503, json: { message: "Firestore is down", code: "unavailable" } }),
  );
  await page.reload();
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible({ timeout: 20_000 });
  await page.unrouteAll();
  await again.click();
  await expect(page.getByRole("definition")).toHaveCount(3);
});
