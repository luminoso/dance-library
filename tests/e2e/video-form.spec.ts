import type { Page, Route } from "@playwright/test";
import { expect, test } from "./library.ts";

// A Salsa video of the demo data that every approved user sees, with Giro à direita at 1:03 and Básico at 6:21.
const id = "demo-video-6";

/** Answers the saves of the video in place of the library, which other tests share. */
const stubSave = (page: Page, answer: (route: Route) => unknown) =>
  page.route(`**/api/videos/${id}`, (route) =>
    route.request().method() === "PUT" ? answer(route) : route.fallback(),
  );
const saved = { json: { updatedVideo: {} } };
const outage = { status: 503, json: { message: "Firestore is down", code: "unavailable" } };

async function openEditor(page: Page) {
  await page.goto(`/video/${id}`);
  await page.getByRole("button", { name: "Edit video" }).click();
  await expect(page.getByLabel("Dance", { exact: true })).toHaveValue("Salsa");
}

test("an edit is locked while it is saved, and open again when that fails", async ({ open }) => {
  const page = await open("ana", { expected: /status of 503 .*demo-video-6$/ });
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await stubSave(page, async (route) => {
    await released;
    await route.fulfill(outage);
  });
  await openEditor(page);
  const description = page.getByLabel("Description (optional)");
  const fields = [
    page.getByLabel("Dance", { exact: true }),
    description,
    page.getByRole("combobox", { name: "Move 1" }),
    page.getByLabel("Time of move 1"),
    page.getByRole("button", { name: /^Now: .* move 1$/ }),
    page.getByRole("button", { name: "Remove move 1" }),
    page.getByRole("button", { name: "Add move", exact: true }),
    page.getByRole("button", { name: "Add move at current time" }),
  ];
  await description.fill("Levar água.");
  for (const field of fields) await expect(field).toBeEnabled();
  const save = page.getByRole("button", { name: "Save changes" });
  await save.click();
  for (const field of fields) await expect(field).toBeDisabled();

  release();
  await expect(page.getByText("The library is not answering.", { exact: false })).toBeVisible();
  for (const field of fields) await expect(field).toBeEnabled();
  await expect(description).toHaveValue("Levar água.");

  await stubSave(page, (route) => route.fulfill(saved));
  await save.click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(save).toHaveCount(0);
});

test("a saved edit asks nothing of somebody who leaves before the lists are here", async ({
  open,
}) => {
  const page = await open("ana");
  await stubSave(page, (route) => route.fulfill(saved));
  await openEditor(page);
  await page.getByLabel("Description (optional)").fill("Levar água.");
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/users", async (route) => {
    await released;
    await route.fallback();
  });
  const reading = page.waitForRequest("**/api/users");
  await page.getByRole("button", { name: "Save changes" }).click();
  await reading;
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await page.getByRole("link", { name: "Back to library" }).click();
  await expect(page.getByLabel("Search anything")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Discard your changes?" })).toHaveCount(0);
  await expect(page.getByText("Changes saved.")).toBeVisible();
  release();
});

test("an edit of a video that is gone keeps its text, and the page asks for the video again", async ({
  open,
}) => {
  const page = await open("ana", { expected: /status of 404 .*demo-video-6$/ });
  await openEditor(page);
  const description = page.getByLabel("Description (optional)");
  await description.fill("Levar água.");
  await page.route(`**/api/videos/${id}`, (route) =>
    route.fulfill({ status: 404, json: { message: "Video not found", code: "not_found" } }),
  );
  const reading = page.waitForRequest(
    (request) => request.method() === "GET" && request.url().endsWith(id),
  );
  await page.getByRole("button", { name: "Save changes" }).click();
  await reading;
  await expect(page.getByText("This is no longer in the library.", { exact: false })).toBeVisible();
  await expect(description).toHaveValue("Levar água.");
});

test("another dance asks for the names of the moves, and the way back brings them again", async ({
  open,
}) => {
  const page = await open("ana");
  await stubSave(page, (route) => route.fulfill(saved));
  await openEditor(page);
  const dance = page.getByLabel("Dance", { exact: true });
  const [first, second] = [1, 2].map((number) =>
    page.getByRole("combobox", { name: `Move ${number}` }),
  ) as [ReturnType<Page["locator"]>, ReturnType<Page["locator"]>];
  const save = page.getByRole("button", { name: "Save changes" });
  const needed = page.getByText("Still needed:");

  await dance.selectOption("Bachata");
  await expect(needed).toHaveText("Still needed: Name for each move");
  await expect(save).toBeDisabled();
  await expect(first).toHaveValue("");
  await expect(second).toHaveValue("");
  await expect(page.getByLabel("Time of move 1")).toHaveValue("01:03");
  await expect(page.getByLabel("Time of move 2")).toHaveValue("06:21");

  await dance.selectOption("Salsa");
  await expect(first).toHaveValue("Giro à direita");
  await expect(second).toHaveValue("Básico");
  await expect(needed).toHaveCount(0);
  await expect(save).toBeEnabled();
  // Nothing is different, so nothing would be lost.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(save).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit video" }).click();
  await dance.selectOption("Bachata");
  await page.getByLabel("Time of move 1").fill("01:10");
  await dance.selectOption("Salsa");
  const sent = page.waitForRequest((request) => request.method() === "PUT");
  await save.click();
  expect((await sent).postDataJSON()).toMatchObject({
    danceName: "Salsa",
    moves: [
      { name: "Giro à direita", timestamp: 70 },
      { name: "Básico", timestamp: 381 },
    ],
  });
});

test("a typed name that is in use is saved in the spelling it has", async ({ open }) => {
  const page = await open("ana");
  await page.route("**/api/videos", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ json: { newVideo: { id } } })
      : route.fallback(),
  );
  await page.goto("/admin/upload");
  await page.getByLabel("YouTube video link").fill("https://youtu.be/invented-id");
  const inUse = (name: string) =>
    page.getByText(`"${name}" is already in use. The video gets that name.`);

  await page.getByLabel("Dance", { exact: true }).selectOption("Add a new dance");
  await page.getByLabel("Name of the new dance").fill("Salsa");
  await expect(page.getByText("is already in use.", { exact: false })).toHaveCount(0);
  await page.getByLabel("Name of the new dance").fill("salsa");
  await expect(inUse("Salsa")).toBeVisible();

  const move = page.getByRole("combobox", { name: "Move 1" });
  await expect(move.getByRole("option", { name: "Copa", exact: true })).toBeAttached();
  await move.selectOption("Add a new move");
  await page.getByLabel("Name of new move 1").fill("copa");
  await expect(inUse("Copa")).toBeVisible();

  await page.getByLabel("Class level").selectOption("Add a new class level");
  await page.getByLabel("Name of the new class level").fill("INICIAÇÃO ");
  await expect(inUse("Iniciação")).toBeVisible();
  await expect(
    page.getByText("Admins and people allowed Iniciação will see this video."),
  ).toBeVisible();

  const sent = page.waitForRequest((request) => request.method() === "POST");
  await page.getByRole("main").getByRole("button", { name: "Add video" }).click();
  expect((await sent).postDataJSON()).toMatchObject({
    danceName: "Salsa",
    classLevel: "Iniciação",
    moves: [{ name: "Copa", timestamp: 0 }],
  });
  await expect(page.getByText("Video added.")).toBeVisible();
});

test("names that do not load are an error to try again, and the draft stays", async ({ open }) => {
  const page = await open("ana", { expected: /status of 503 .*\/api\/videos\/taxonomy/ });
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/videos/taxonomy", async (route) => {
    await released;
    await route.fulfill(outage);
  });
  await page.goto("/admin/upload");
  const description = page.getByLabel("Description (optional)");
  await description.fill("Levar água.");
  release();
  // The site asks again by itself before it says so.
  const notice = page.getByText("The library is not answering. Try again in a moment.");
  await expect(notice).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Dance", { exact: true })).toHaveCount(0);

  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByLabel("Dance", { exact: true })).toBeFocused();
  await expect(description).toHaveValue("Levar água.");
  await page.getByLabel("Dance", { exact: true }).selectOption("Salsa");
});
