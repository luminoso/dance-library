import type { Page } from "@playwright/test";
import { expect, test } from "./library.ts";

const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const years = (page: Page) => page.getByRole("heading", { level: 2 });
const cards = (page: Page) => page.getByRole("article");

test("the front page is a timeline of events, and one opens on its videos and back", async ({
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

for (const [device, viewport] of Object.entries({
  computer: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
})) {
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
    await expect(title(page, "Gala de Natal")).toBeFocused();
  });
}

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
    { name: "Gala", count: 1, date: "2026-01-01T00:00:00.000Z", dances: ["Salsa"] },
    { name: "Party", count: 1, dances: ["Salsa"] },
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
