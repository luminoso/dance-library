import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./library.ts";
import { playerTime, pressPlay } from "./youtube.ts";

const title = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const years = (page: Page) => page.getByRole("heading", { level: 2 });
const cards = (page: Page) => page.getByRole("article");
const others = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { level: 2, name: "Other videos of this event" }),
  });
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
/** Clicks without Playwright scrolling the link into sight first. */
const clickInPlace = (page: Page, name: string) =>
  page.getByRole("link", { name }).dispatchEvent("click");

const viewports = {
  computer: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
};

test("the front page is a timeline of events, and an event's page opens from its video and goes back", async ({
  open,
}) => {
  const page = await open("rui");
  await expect(title(page, "Events")).toBeVisible();
  await expect(years(page)).toHaveText(["2026", "2025", "2024", "No date"]);
  await expect(page.getByRole("heading", { level: 3 }).first()).toHaveText("Noite de Salsa");
  const of2025 = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "2025" }) });
  await expect(of2025).toContainText("3 events");
  await expect(of2025.getByRole("heading", { level: 3 })).toHaveText([
    "Gala de Natal",
    "Encontro de Outono",
    "Noite na Praia",
  ]);
  await expect(cards(page).last()).toContainText("Festa de Aniversário");
  await expect(cards(page).filter({ hasText: "Gala de Natal" })).toContainText(
    "December 2025 · 1 video",
  );
  await expect(page.getByLabel("Sort by")).toHaveCount(0);

  await page.getByRole("link", { name: "Encontro de Outono" }).click();
  await expect(title(page, "Salsa: Encontro de Outono, sessão 1")).toBeFocused();
  await page.getByRole("link", { name: "Encontro de Outono", exact: true }).click();
  await expect(title(page, "Encontro de Outono")).toBeFocused();
  await expect(page).toHaveTitle("Encontro de Outono - Dance Move Library");
  await expect(page.getByText("4 videos", { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveCount(4);
  await page.getByLabel("Dance", { exact: true }).selectOption("Samba");
  await expect(cards(page)).toHaveCount(1);
  await expect(title(page, "Encontro de Outono")).toBeVisible();
  await expect(page.getByText("1 video", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "All events" }).click();
  await expect(title(page, "Events")).toBeFocused();
  await expect(page).toHaveTitle("Dance Move Library");
  await expect(years(page)).toHaveCount(4);
  await page.goBack();
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(years(page)).toHaveCount(4);
});

for (const [device, viewport] of Object.entries(viewports)) {
  test(`the row of years jumps to each with the keyboard, on a ${device}`, async ({ open }) => {
    const page = await open("rui", { viewport });
    const row = page.getByRole("navigation", { name: "Jump to a year" });
    await expect(row.getByRole("button")).toHaveText(["2026", "2025", "2024", "No date"]);
    // The first card shows without scrolling, below the filters and the row.
    await expect(cards(page).first().getByRole("heading")).toBeInViewport({ ratio: 1 });

    await row.getByRole("button", { name: "2026" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const year = page.getByRole("heading", { level: 2, name: "2025" });
    await expect(year).toBeFocused();
    await expect(year).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("link", { name: "Gala de Natal" })).toBeInViewport({ ratio: 1 });
    // On from there, the first event of that year.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Gala de Natal" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(title(page, "Bachata: Gala de Natal, sessão 1")).toBeFocused();
    await expect.poll(() => playerTime(page)).toBe(0);
    // Its only video.
    await expect(cards(page)).toHaveCount(0);
    await page.getByRole("link", { name: "Gala de Natal", exact: true }).press("Enter");
    await expect(title(page, "Gala de Natal")).toBeFocused();
  });

  test(`an event opens its player in one click, with its other videos below, on a ${device}`, async ({
    open,
  }) => {
    const page = await open("rui", { viewport });
    await page.getByRole("link", { name: "Gala de Natal" }).click();
    await expect(title(page, "Bachata: Gala de Natal, sessão 1")).toBeFocused();
    await expect.poll(() => playerTime(page)).toBe(0);
    await page.goBack();

    await page.getByRole("link", { name: "Encontro de Outono" }).press("Enter");
    await expect(title(page, "Salsa: Encontro de Outono, sessão 1")).toBeFocused();
    await page.goBack();
    await page.getByRole("link", { name: "Encontro de Outono" }).click();
    await expect(title(page, "Salsa: Encontro de Outono, sessão 1")).toBeFocused();
    await expect.poll(() => playerTime(page)).toBe(0);
    await expect(others(page).getByRole("heading", { level: 3 })).toHaveText([
      "Bachata: Encontro de Outono, sessão 2",
      "Samba: Encontro de Outono, sessão 3",
      "Lindy hop: Encontro de Outono, sessão 4",
    ]);
    await expect(others(page).getByRole("link", { name: /^See all/ })).toHaveCount(0);
    const player = page.getByTitle("YouTube video player");
    const first = await player.getAttribute("src");
    await pressPlay(page);

    const next = others(page).getByRole("link", { name: /^Samba/ });
    await next.scrollIntoViewIfNeeded();
    expect(await scrollY(page)).toBeGreaterThan(0);
    // The player sticks to the top on a phone, but only beside its own moves and title.
    const [list, frame] = [await others(page).boundingBox(), await player.boundingBox()];
    expect(frame!.y + frame!.height).toBeLessThanOrEqual(list!.y);
    await next.press("Enter");
    await expect(title(page, "Samba: Encontro de Outono, sessão 3")).toBeFocused();
    await expect(page).toHaveTitle("Samba: Encontro de Outono, sessão 3 - Dance Move Library");
    expect(await scrollY(page)).toBe(0);
    await expect(player).toHaveCount(1);
    await expect(player).not.toHaveAttribute("src", first!);
    await expect.poll(() => playerTime(page)).toBe(0);
    await expect(others(page).getByRole("heading", { level: 3 })).toHaveText([
      "Salsa: Encontro de Outono, sessão 1",
      "Bachata: Encontro de Outono, sessão 2",
      "Lindy hop: Encontro de Outono, sessão 4",
    ]);
  });

  test(`the way back from a video keeps the place in the timeline, on a ${device}`, async ({
    open,
  }) => {
    const page = await open("rui", { viewport });
    await page.clock.install();
    await page.reload();
    const card = page.getByRole("link", { name: "Encontro da Escola" });
    await expect(card).toBeVisible();
    await page.evaluate(() => scrollTo(0, 1000));
    const place = await scrollY(page);
    expect(place).toBeGreaterThan(500);
    const isBack = async () => {
      await expect(title(page, "Events")).toBeAttached();
      await expect.poll(() => scrollY(page)).toBe(place);
      await expect(card).toBeFocused();
      await expect(page).toHaveURL("/");
    };
    const backToLibrary = page.getByRole("link", { name: "Back to library" });

    await clickInPlace(page, "Encontro da Escola");
    // Longer than the browser keeps an answer that no page shows.
    await expect(backToLibrary).toBeVisible();
    await page.clock.fastForward("02:00:00");
    await page.goBack();
    await isBack();

    await clickInPlace(page, "Encontro da Escola");
    await backToLibrary.click();
    await isBack();
    // And again from there, by way of another video of the event.
    await clickInPlace(page, "Encontro da Escola");
    await others(page)
      .getByRole("link", { name: /^Lindy hop/ })
      .click();
    await expect(title(page, "Lindy hop: Encontro da Escola, sessão 2")).toBeFocused();
    await backToLibrary.click();
    await isBack();
    // A filter stays where it is, and the tab goes to the top.
    await page.evaluate(() => scrollTo(0, 300));
    const filter = page.getByLabel("Dance", { exact: true });
    if (device === "computer") {
      await filter.evaluate((select: HTMLSelectElement) => {
        select.value = "Salsa";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await expect(title(page, "Results")).toBeAttached();
      expect(await scrollY(page)).toBe(300);
      await page.goBack();
      await expect(title(page, "Events")).toBeAttached();
    }
    await clickInPlace(page, "Events");
    await expect.poll(() => scrollY(page)).toBe(0);

    // From a video, the library's name opens it at its top.
    await clickInPlace(page, "Encontro da Escola");
    await expect(title(page, "Salsa: Encontro da Escola, sessão 1")).toBeFocused();
    await page.getByRole("link", { name: "Dance Move Library" }).click();
    await expect(title(page, "Events")).toBeFocused();
    expect(await scrollY(page)).toBe(0);
  });
}

test("a card's picture turns into the player, from the timeline and from the other videos", async ({
  open,
}) => {
  const page = await open("rui", { viewport: viewports.computer });
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      const { ready } = transition;
      ready.then(
        () => {
          const player = document
            .getAnimations()
            .map(({ effect }) => effect as KeyframeEffect)
            .find(({ pseudoElement }) => pseudoElement === "::view-transition-group(player)");
          const width = parseFloat(String(player?.getKeyframes()[0]?.width));
          document.documentElement.dataset.morph = `from ${Math.round(width)}px`;
        },
        (error: unknown) => (document.documentElement.dataset.morph = String(error)),
      );
      return transition;
    };
  });
  await page.reload();
  /** The movement starts at the size of the card's picture. */
  const opensFrom = async (link: Locator) => {
    const width = await page
      .getByRole("article")
      .filter({ has: link })
      .evaluate((card) => Math.round(card.firstElementChild!.getBoundingClientRect().width));
    await link.click();
    await expect(page.locator("html")).toHaveAttribute("data-morph", `from ${width}px`);
    await page.evaluate(() => delete document.documentElement.dataset.morph);
  };
  await opensFrom(page.getByRole("link", { name: "Encontro de Outono" }));
  await opensFrom(page.getByRole("link", { name: /^Samba/ }));
  await expect(title(page, "Samba: Encontro de Outono, sessão 3")).toBeFocused();
});

test("a video outside an event has no list, and an admin who edits does not see it", async ({
  open,
}) => {
  const page = await open("ana");
  // Of a class level.
  await page.goto("/video/demo-video-1");
  await expect.poll(() => playerTime(page)).toBe(0);
  await expect(cards(page)).toHaveCount(0);

  await page.goto("/");
  // The timeline says that this one is alone, so not even a placeholder shows while the list loads.
  await page.route("**/api/videos?*", () => {});
  await page.getByRole("link", { name: "Gala de Natal" }).click();
  await expect.poll(() => playerTime(page)).toBe(0);
  await expect(page.locator("section")).toHaveCount(0);
  await page.goBack();
  await page.getByRole("link", { name: "Noite na Praia" }).click();
  await expect(page.locator("section[aria-busy=true]")).toBeVisible();
  await page.unrouteAll();
  await page.goBack();

  await page.getByRole("link", { name: "Encontro de Outono" }).click();
  await expect(cards(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Edit video" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test("an event with more videos than one page of the list leads to all of them", async ({
  open,
}) => {
  const page = await open("rui");
  await page.route("**/api/videos?*", async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.paginatedVideos.total = 30;
    await route.fulfill({ response, json });
  });
  await page.getByRole("link", { name: "Encontro de Outono" }).click();
  await others(page).getByRole("link", { name: "See all 30 videos of the event" }).click();
  await expect(title(page, "Encontro de Outono")).toBeFocused();
  await expect(page.getByText("30 videos", { exact: true })).toBeVisible();
});

test("the player works when the other videos do not load, and they can be tried again", async ({
  open,
}) => {
  const page = await open("rui", { expected: /status of 503 .*\/api\/videos\?/ });
  await page.route("**/api/videos?*", (route) =>
    route.fulfill({ status: 503, json: { message: "Firestore is down", code: "unavailable" } }),
  );
  await page.getByRole("link", { name: "Encontro de Outono" }).click();
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => playerTime(page)).toBe(0);
  await page.unrouteAll();
  await again.click();
  await expect(others(page).getByRole("article")).toHaveCount(3);
});

test("on a computer the year stays in sight beside its cards, and a jump goes back to its top", async ({
  open,
}) => {
  const page = await open("rui", {
    viewport: { width: 1024, height: 600 },
    reducedMotion: "reduce",
  });
  const year = page.getByRole("heading", { level: 2, name: "2026" });
  const first = page.getByRole("link", { name: "Noite de Salsa" });
  await expect(first).toBeVisible();
  await page.evaluate(() => scrollTo(0, 620));
  await expect(first).not.toBeInViewport();
  await expect(year).toBeInViewport({ ratio: 1 });
  // What a click does without Playwright scrolling the button into sight first.
  await page.getByRole("button", { name: "2026" }).dispatchEvent("click");
  await expect(first).toBeInViewport({ ratio: 1 });
  await expect(year).toBeFocused();
});

test("events of one year have no row of years, and a library without events leads to the classes", async ({
  open,
}) => {
  const page = await open("rui");
  const answer = (events: object[]) =>
    page.route("**/api/events", (route) => route.fulfill({ json: { events } }));
  await answer([
    { name: "Gala", count: 1, date: "2026-01-01T00:00:00.000Z", videoId: "a", dances: ["Salsa"] },
    { name: "Party", count: 1, videoId: "b", dances: ["Salsa"] },
  ]);
  await page.reload();
  await expect(years(page)).toHaveText(["2026", "No date"]);
  await expect(page.getByText("January 2026 · 1 video")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Jump to a year" })).toHaveCount(0);

  await answer([]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "No events yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add video" })).toHaveCount(0);
  await page.getByRole("link", { name: "Go to classes" }).click();
  await expect(title(page, "Classes")).toBeFocused();
  await expect(cards(page).first()).toBeVisible();
});

test("an empty library offers an admin to add a video", async ({ open }) => {
  const page = await open("joao");
  await page.route("**/api/events", (route) => route.fulfill({ json: { events: [] } }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "No events yet" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Add video" }).click();
  await expect(title(page, "Add a video")).toBeVisible();
});

test("every address of the library marks its tab, and links from before still work", async ({
  open,
}) => {
  const page = await open("rui");
  const current = page
    .getByRole("navigation", { name: "Events and classes" })
    .locator("[aria-current]");
  for (const [address, heading, tab] of [
    ["/", "Events", ["Events"]],
    ["/?view=classes", "Classes", ["Classes"]],
    ["/?view=classes&sort=date_asc", "Classes", ["Classes"]],
    ["/?category=event:encontro de outono", "encontro de outono", ["Events"]],
    ["/?category=class:Iniciação&dance=Salsa", "Iniciação", ["Classes"]],
    ["/?q=salsa", "Results", []],
    ["/?sort=date_asc", "All videos", []],
    ["/?page=2", "All videos", []],
  ] as const) {
    await page.goto(address);
    await expect(title(page, heading), address).toBeVisible();
    await expect(cards(page).first(), address).toBeVisible();
    await expect(current, address).toHaveText([...tab]);
  }
});

test("all videos stay on the page at their first page and in their default order", async ({
  open,
}) => {
  const page = await open("ana");
  await page.goto("/?page=2");
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(page.getByLabel("Pages").locator("[aria-current]")).toHaveText("1");
  await expect(title(page, "All videos")).toBeFocused();
  await page.getByLabel("Sort by").selectOption("Date (oldest)");
  await expect(cards(page).first()).toContainText("25/05/2024");
  await page.getByLabel("Sort by").selectOption("Date (newest)");
  await expect(cards(page).first()).toContainText("/2026");
  await expect(title(page, "All videos")).toBeVisible();
});

test("a search from either tab covers events and classes, and clearing goes back to a tab", async ({
  open,
}) => {
  const page = await open("rui");
  await page.getByLabel("Search anything").fill("bachata");
  await expect(title(page, "Results")).toBeVisible();
  await expect(page.getByLabel("Search anything")).toBeFocused();
  await expect(page.getByRole("link", { name: "Bachata: Gala de Natal, sessão 1" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bachata: Iniciação, sessão 2" })).toBeVisible();

  await page.getByRole("link", { name: "Classes" }).click();
  await expect(title(page, "Classes")).toBeVisible();
  await expect(page.getByLabel("Search anything")).toHaveValue("");
  await expect(cards(page).filter({ hasText: "Gala de Natal" })).toHaveCount(0);
  // The counts cover the whole library here too.
  await expect(page.getByLabel("Category").locator("option", { hasText: "Gala" })).toHaveText(
    "Gala de Natal (1)",
  );
  await page.getByLabel("Category").selectOption("Iniciação (10)");
  await expect(title(page, "Iniciação")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(title(page, "Classes")).toBeFocused();
});
