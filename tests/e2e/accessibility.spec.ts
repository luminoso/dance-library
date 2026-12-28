import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./library.ts";
import { playerTime } from "./youtube.ts";

async function check(page: Page, name: string) {
  // Text that is still fading in has too little contrast. A spinner never finishes.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const found = violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`);
  expect.soft(found, name).toEqual([]);
}

for (const [device, viewport] of Object.entries({
  computer: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
})) {
  test(`no page breaks WCAG for people who are not in, on a ${device}`, async ({ open }) => {
    const guest = await open("guest", { viewport });
    for (const [path, heading] of [
      ["/", "Sign in to the library"],
      ["/about", "About the library"],
      ["/privacy", "Privacy policy"],
      ["/terms", "Terms of service"],
      ["/nowhere", "Page not found"],
    ] as const) {
      await guest.goto(path);
      await expect(guest.getByRole("heading", { name: heading })).toBeVisible();
      await check(guest, path);
    }
    for (const [person, heading] of [
      ["ines", "Your account is waiting for approval"],
      ["marta", "Access was refused"],
    ] as const) {
      const page = await open(person, { viewport });
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await check(page, heading);
    }
  });

  test(`no page or dialog breaks WCAG for an admin, on a ${device}`, async ({ open }) => {
    test.slow();
    const page = await open("joao", { viewport });
    const dialog = page.getByRole("dialog").filter({ has: page.getByRole("heading") });
    /** Opens a dialog, checks it and leaves it. */
    const checkDialog = async (button: string) => {
      const opener = page.getByRole("button", { name: button }).first();
      await opener.click();
      await expect(dialog).toBeVisible();
      await check(page, button);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    };

    await expect(page.getByRole("article").first()).toBeVisible();
    await check(page, "library, events");
    for (const [path, heading] of [
      ["/?category=event:Encontro de Outono", "Encontro de Outono"],
      ["/?view=classes", "Classes"],
      ["/?view=all", "All videos"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("article").first()).toBeVisible();
      await check(page, path);
    }
    await page.goto("/?q=nothing-like-this");
    await expect(page.getByRole("heading", { name: "No videos found" })).toBeVisible();
    await check(page, "library, nothing found");

    await page.goto("/video/demo-video-10?t=100");
    await expect.poll(() => playerTime(page)).toBe(0);
    await expect(page.getByRole("article").first()).toBeVisible();
    await check(page, "video");
    await checkDialog("Delete video");
    await page.getByRole("button", { name: "Edit video" }).click();
    await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await check(page, "video, editing");

    await page.goto("/admin/upload");
    await expect(page.getByText("Still needed:")).toBeVisible();
    await check(page, "upload");

    for (const path of ["manage-dances", "manage-moves", "manage-categories"]) {
      await page.goto(`/admin/${path}`);
      await expect(page.getByRole("listitem").first()).toBeVisible();
      await check(page, path);
      for (const action of ["Rename:", "Merge:", "Delete:"]) await checkDialog(action);
    }
    await page.getByRole("tab", { name: "Class levels" }).click();
    await expect(page.getByRole("button", { name: "Rename: Iniciação" })).toBeVisible();
    await check(page, "manage-categories, class levels");
    for (const action of ["Rename:", "Merge:", "Delete:"]) await checkDialog(action);

    await page.goto("/admin/manage-users");
    await page.getByRole("tab", { name: /^Approved/ }).click();
    await expect(page.getByRole("row", { name: /Rui Matos/ })).toBeVisible();
    await check(page, "manage-users");
    await page.getByRole("button", { name: "Actions for Rui Matos" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await check(page, "menu of a user");
    await page.getByRole("menuitem", { name: "Manage access" }).click();
    await expect(dialog).toBeVisible();
    await check(page, "access of a user");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Actions for Rui Matos" })).toBeFocused();

    await page.goto("/admin/stats");
    await page.getByRole("button", { name: "Show the numbers" }).click();
    await expect(page.getByRole("row", { name: /^Rui Matos/ })).toBeVisible();
    await check(page, "stats");

    await page.goto("/admin/audit-log");
    await expect(page.getByText("Uploaded video for dance: Salsa.")).toBeVisible();
    // The changes of the edited video fit in two lines on a computer.
    const showChanges = page.getByRole("button", { name: "Show changes" });
    await expect(showChanges).toHaveCount(device === "phone" ? 1 : 0);
    await check(page, "audit-log");
  });
}
