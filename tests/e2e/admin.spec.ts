import { expect, test } from "./library.ts";
import { playerTime, skipTo } from "./youtube.ts";

test("a video that an admin adds is there for students to find", async ({ open }) => {
  const admin = await open("ana");
  await admin.getByRole("link", { name: "Add video" }).click();
  await expect(admin.getByText("Still needed:")).toContainText("YouTube video link");
  // YouTube has no video with this ID, so the title is the dance, with and without a network.
  await admin.getByLabel("YouTube video link").fill("https://youtube.com/shorts/invented-id");
  await expect(admin.getByText("10:00")).toBeVisible();
  await admin.getByLabel("Dance", { exact: true }).selectOption("Add a new dance");
  await admin.getByLabel("Name of the new dance").fill("Forró");
  // Always the newest video, and never of a later year than the tests expect.
  await admin.getByLabel("Date", { exact: true }).fill("2026-12-31");
  await expect(admin.getByText(/^Every approved user will see this video/)).toBeVisible();
  await admin.getByRole("combobox", { name: "Move 1" }).selectOption("Add a new move");
  await admin.getByLabel("Name of new move 1").fill("Balanço");
  await expect.poll(() => playerTime(admin)).toBe(0);
  await skipTo(admin, 83);
  await admin.getByRole("button", { name: /^Now: .* move 1$/ }).click();
  await expect(admin.getByLabel("Time of move 1")).toHaveValue("01:23");
  await admin.getByRole("main").getByRole("button", { name: "Add video" }).click();
  // The server gives YouTube 3 seconds to say the title.
  await expect(admin.getByText("Video added.")).toBeVisible({ timeout: 10_000 });
  await expect(admin.getByRole("button", { name: /^Go to.*01:23.*Balanço$/ })).toBeVisible();

  const student = await open("rui");
  await student.getByLabel("Search anything").fill("balanco");
  await expect(student.getByRole("article")).toHaveCount(1);
  await student.getByRole("link", { name: "Forró" }).click();
  await expect(student.getByRole("heading", { level: 1, name: "Forró" })).toBeAttached();
  await expect(student.getByRole("button", { name: /^Go to.*01:23.*Balanço$/ })).toBeVisible();
});

test("times marked before the moves have names are not lost", async ({ open }) => {
  const page = await open("ana");
  await page.goto("/admin/upload");
  await page.getByLabel("YouTube video link").fill("https://youtu.be/invented-id");
  await expect.poll(() => playerTime(page)).toBe(0);
  for (const seconds of [83, 130]) {
    await skipTo(page, seconds);
    await page.getByRole("button", { name: "Add move at current time" }).click();
  }
  await expect(page.getByText("Still needed:")).toHaveText("Still needed: Dance");
  await page.getByLabel("Dance", { exact: true }).selectOption("Bachata");
  await page.getByLabel("Dance", { exact: true }).selectOption("Salsa");
  await expect(page.getByLabel("Time of move 2")).toHaveValue("01:23");
  await expect(page.getByLabel("Time of move 3")).toHaveValue("02:10");
  const add = page.getByRole("main").getByRole("button", { name: "Add video" });
  await expect(add).toBeDisabled();
  for (const [number, name] of [
    [2, "Copa"],
    [3, "Setenta"],
  ] as const) {
    await page.getByRole("button", { name: "Name for each move" }).click();
    const select = page.getByRole("combobox", { name: `Move ${number}` });
    await expect(select).toBeFocused();
    await select.selectOption(name);
  }
  await expect(page.getByText("Still needed:")).toHaveCount(0);
  await expect(add).toBeEnabled();
});

test("editing a video keeps its class level and its event", async ({ open }) => {
  const page = await open("ana");
  await page.goto("/video/demo-video-5");
  const categories = page.getByText("Event: Festa de Verão · Class level: Iniciação");
  await expect(categories).toBeVisible();
  await page.getByRole("button", { name: "Edit video" }).click();
  await expect(page.getByLabel("Class level")).toHaveValue("Iniciação");
  await expect(page.getByLabel("Event")).toHaveValue("Festa de Verão");
  await page.getByLabel("Description (optional)").fill("Levar sapatos de sola lisa.");
  await expect(page.getByRole("button", { name: "Save changes" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Levar sapatos de sola lisa.")).toBeVisible();
  await expect(categories).toBeVisible();
});

test("an edit never undoes what another admin saved in the meantime", async ({ open }) => {
  const [ana, joao] = [
    await open("ana", { expected: /status of 409 .*demo-video-9$/ }),
    await open("joao"),
  ];
  for (const page of [ana, joao]) {
    await page.goto("/video/demo-video-9");
    await page.getByRole("button", { name: "Edit video" }).click();
  }
  await joao.getByLabel("Description (optional)").fill("Do João");
  await joao.getByRole("button", { name: "Save changes" }).click();
  await expect(joao.getByText("Changes saved.")).toBeVisible();

  const description = ana.getByLabel("Description (optional)");
  await description.fill("Da Ana");
  await ana.getByRole("button", { name: "Save changes" }).click();
  await expect(
    ana.getByText("Somebody else changed this video in the meantime.", { exact: false }),
  ).toBeVisible();
  await expect(description).toHaveValue("Da Ana");
  await ana.getByRole("button", { name: "Load the new version" }).click();
  await expect(description).toHaveValue("Do João");
  await description.fill("Do João e da Ana");
  await ana.getByRole("button", { name: "Save changes" }).click();
  await expect(ana.getByText("Do João e da Ana")).toBeVisible();
});

test("a video opened from the library can be edited once its newest version is here", async ({
  open,
}) => {
  const page = await open("ana");
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/videos/demo-video-28", async (route) => {
    await released;
    const response = await route.fetch();
    await route.fulfill({ json: { ...(await response.json()), description: "Mais nova" } });
  });
  await page.goto("/?view=all");
  await page.getByRole("link", { name: "Kizomba: Festival de Primavera, sessão 6" }).click();
  await expect(page.getByRole("button", { name: /^Go to.*Estrela$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit video" })).toBeDisabled();
  release();
  await page.getByRole("button", { name: "Edit video" }).click();
  await expect(page.getByLabel("Description (optional)")).toHaveValue("Mais nova");
});

test("an approval that ends late leaves the open dialog and its person alone", async ({ open }) => {
  const page = await open("ana");
  await page.goto("/admin/manage-users");
  // Nobody is really approved, because other tests need them waiting.
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/approve", async (route) => {
    await released;
    await route.fulfill({ json: { updatedUser: {} } });
  });
  for (const name of ["Inês Prata", "Tiago Nunes"]) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    // By its menu, because the one before may still be fading out.
    const menu = page.getByRole("menu", { name: `Actions for ${name}` });
    await menu.getByRole("menuitem", { name: "Approve" }).click();
  }

  await page.getByRole("tab", { name: /^Approved/ }).click();
  await page.getByRole("button", { name: "Actions for Rui Matos" }).click();
  await page.getByRole("menuitem", { name: "Manage access" }).click();
  const dialog = page.getByRole("dialog", { name: "Manage access for Rui Matos" });
  await dialog.getByLabel("Intermédio").check();
  release();
  await expect(page.getByText("Inês Prata can now open the library.")).toBeVisible();
  await expect(page.getByText("Tiago Nunes can now open the library.")).toBeVisible();

  await expect(dialog.getByLabel("Iniciação")).toBeChecked();
  await expect(dialog.getByLabel("Intermédio")).toBeChecked();
  const saved = page.waitForRequest((request) => request.url().endsWith("/access"));
  await dialog.getByRole("button", { name: "Save" }).click();
  expect((await saved).url()).toContain("/users/demo-rui/");
  expect((await saved).postDataJSON()).toEqual({ allowedClasses: ["Iniciação", "Intermédio"] });
  await expect(page.getByRole("row", { name: /Rui Matos/ })).toContainText("Intermédio");
  await expect(page.getByRole("heading", { name: /^Manage access/ })).toHaveCount(0);
});

test("an account shows that it is being approved, and is approved once", async ({ open }) => {
  const page = await open("ana", { expected: /status of 503 .*\/demo-tiago\/approve$/ });
  await page.goto("/admin/manage-users");
  // Nobody is really approved, because other tests need them waiting.
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  const asked: string[] = [];
  await page.route("**/approve", async (route) => {
    const id = route.request().url().split("/").at(-2)!;
    asked.push(id);
    await released;
    await route.fulfill(
      id === "demo-tiago"
        ? { status: 503, json: { message: "Firestore is down", code: "unavailable" } }
        : { json: { updatedUser: {} } },
    );
  });
  const actions = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
  const approve = async (name: string) => {
    await actions(name).click();
    const menu = page.getByRole("menu", { name: `Actions for ${name}` });
    await menu.getByRole("menuitem", { name: "Approve" }).click();
    await expect(menu).toBeHidden();
  };
  const ines = page.getByRole("row", { name: /Inês Prata/ });
  const tiago = page.getByRole("row", { name: /Tiago Nunes/ });

  await approve("Inês Prata");
  await expect(ines).toHaveAttribute("aria-busy", "true");
  await expect(ines.getByRole("button", { name: "Loading..." })).toBeDisabled();
  await expect(actions("Inês Prata")).toBeFocused();
  await expect(tiago).toHaveAttribute("aria-busy", "false");
  await approve("Inês Prata");
  await approve("Tiago Nunes");
  release();
  await expect(page.getByText("Inês Prata can now open the library.")).toBeVisible();
  await expect(
    page.getByText("The library is not answering. Try again in a moment."),
  ).toBeVisible();
  expect(asked).toEqual(["demo-ines", "demo-tiago"]);

  const access = page.getByRole("dialog", { name: "Manage access for Inês Prata" });
  await access.getByRole("button", { name: "Cancel" }).click();
  for (const row of [ines, tiago]) {
    await expect(row).toHaveAttribute("aria-busy", "false");
    await expect(row.getByRole("button", { name: "Loading..." })).toHaveCount(0);
  }
});

test("class levels that do not load are not taken for none", async ({ open }) => {
  const page = await open("ana", { expected: /status of 503 .*\/api\/videos\/taxonomy$/ });
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/videos/taxonomy", async (route) => {
    await released;
    await route.fulfill({
      status: 503,
      json: { message: "Firestore is down", code: "unavailable" },
    });
  });
  await page.goto("/admin/manage-users");
  await page.getByRole("tab", { name: /^Approved/ }).click();
  const manageAccess = async (name: string) => {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Manage access" }).click();
    return page.getByRole("dialog", { name: `Manage access for ${name}` });
  };

  // João has no class level of his own.
  const joao = await manageAccess("João Vale");
  await expect(joao.getByText("Loading...")).toBeVisible();
  await expect(joao.getByText("No class levels available")).toHaveCount(0);
  release();
  // The site asks again by itself before it says so.
  await expect(joao.getByRole("alert")).toContainText("The library is not answering.", {
    timeout: 20_000,
  });
  await expect(joao.getByText("No class levels available")).toHaveCount(0);
  await joao.getByRole("button", { name: "Cancel" }).click();

  const rui = await manageAccess("Rui Matos");
  await expect(rui.getByRole("alert")).toBeVisible({ timeout: 20_000 });
  await expect(rui.getByLabel("Iniciação")).toBeChecked();
  await page.unrouteAll();
  await rui.getByRole("button", { name: "Try again" }).click();
  await expect(rui.getByLabel("Intermédio")).toBeVisible();
  await expect(rui.getByLabel("Iniciação")).toBeChecked();
  await expect(rui.getByRole("alert")).toHaveCount(0);
});

test("a new name that is in use says that the two become one", async ({ open }) => {
  const page = await open("ana");
  await page.goto("/admin/manage-categories");
  await page.getByRole("button", { name: "Rename: Festa de Verão" }).click();
  const dialog = page.getByRole("dialog", { name: 'Rename "Festa de Verão"' });
  const name = dialog.getByLabel("New event name");
  const rename = dialog.getByRole("button", { name: "Rename" });
  const warning = dialog.getByRole("alert");
  await expect(rename).toBeDisabled();

  await name.fill(" Encontro de Outono ");
  await expect(warning).toContainText(
    '"Encontro de Outono" is already in use. With this name the two become one.',
  );
  await expect(warning).toContainText("This action cannot be undone.");
  await expect(rename).toBeEnabled();
  // Names are the same only when they are spelled the same.
  for (const free of ["encontro de outono", "Encontro de Inverno"]) {
    await name.fill(free);
    await expect(warning).toHaveCount(0);
    await expect(rename).toBeEnabled();
  }
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("a rename to a free name does not warn once the lists have that name", async ({ open }) => {
  const page = await open("ana");
  await page.goto("/admin/manage-categories");
  await page.getByRole("button", { name: "Rename: Festa de Verão" }).click();
  const dialog = page.getByRole("dialog", { name: 'Rename "Festa de Verão"' });
  // Nothing is really renamed, because other tests look for the event.
  await page.route("**/api/manage/categories/rename", (route) =>
    route.fulfill({ json: { affectedCount: 1 } }),
  );
  await page.route("**/api/videos/taxonomy", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll("Festa de Verão", "Encontro de Inverno");
    await route.fulfill({ response, body });
  });
  // The dialog stays open until every list is read again.
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/users", async (route) => {
    await released;
    await route.fallback();
  });
  await dialog.getByLabel("New event name").fill("Encontro de Inverno");
  await dialog.getByRole("button", { name: "Rename" }).click();
  await expect(page.getByText("Encontro de Inverno", { exact: true })).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  release();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test("renaming a class level keeps the access of its students", async ({ open }) => {
  const student = await open("sofia");
  await student.goto("/video/demo-video-3");
  await expect(student.getByText("Class level: Avançado", { exact: false })).toBeVisible();

  const admin = await open("ana");
  await admin.goto("/admin/manage-categories");
  await admin.getByRole("tab", { name: "Class levels" }).click();
  await admin.getByRole("button", { name: "Rename: Avançado" }).click();
  const dialog = admin.getByRole("dialog", { name: 'Rename "Avançado"' });
  await dialog.getByLabel("New class level name").fill("Terceiro ano");
  await dialog.getByRole("button", { name: "Rename" }).click();
  await expect(dialog).toBeHidden();
  await expect(admin.getByRole("button", { name: "Rename: Terceiro ano" })).toBeVisible();

  await student.reload();
  await expect(student.getByText("Class level: Terceiro ano", { exact: false })).toBeVisible();
});

test("deleting an event warns that videos become public, and merging avoids it and moves the cards", async ({
  open,
}) => {
  const admin = await open("ana", { expected: /status of 409 .*\/api\/manage\/categories\/event/ });
  const festival = admin.getByRole("article").filter({ hasText: "Festival de Primavera" });
  const party = admin.getByRole("article").filter({ hasText: "Festa de Verão" });
  await expect(festival).toContainText("5 videos");
  await expect(party).toContainText("5 videos");
  await admin.getByRole("link", { name: /^Admin/ }).click();
  await admin.getByRole("link", { name: "Categories" }).click();
  await expect(admin.getByRole("tab", { name: "Events" })).toHaveAttribute("aria-selected", "true");
  await admin.getByRole("button", { name: "Delete: Festival de Primavera" }).click();
  const deleting = admin.getByRole("dialog", { name: 'Delete "Festival de Primavera"?' });
  await deleting.getByRole("button", { name: "Delete" }).click();
  await expect(deleting.getByText(/^5 videos have no other category/)).toBeVisible();
  await expect(deleting.getByRole("button", { name: "Delete" })).toBeDisabled();
  await expect(deleting.getByLabel(/^Type/)).toBeFocused();

  await deleting.getByRole("button", { name: "Merge instead" }).click();
  const merging = admin.getByRole("dialog", { name: 'Merge "Festival de Primavera"' });
  await expect(merging.getByRole("button", { name: "Merge" })).toBeDisabled();
  await merging.getByLabel("Merge into this event").selectOption("Festa de Verão");
  await merging.getByRole("button", { name: "Merge" }).click();
  await expect(merging).toBeHidden();
  await expect(admin.getByText("Festa de Verão")).toBeVisible();
  await expect(admin.getByText("Festival de Primavera")).toHaveCount(0);

  await admin.getByRole("link", { name: "Library", exact: true }).click();
  await expect(party).toContainText("10 videos");
  await expect(festival).toHaveCount(0);

  // One of the five. Everybody approved sees it, and its link describes nothing to anybody else.
  const student = await open("rui");
  await student.goto("/video/demo-video-4");
  const event = student.getByRole("link", { name: "Festa de Verão", exact: true });
  await expect(event).toBeVisible();
  const page = await student.request.get("/video/demo-video-4");
  expect(await page.text()).toContain("<title>Dance Move Library</title>");
  await event.click();
  await expect(student.getByRole("heading", { level: 1, name: "Festa de Verão" })).toBeFocused();
});
