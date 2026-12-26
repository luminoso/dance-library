import { expect, test } from "@playwright/test";

test("a demo user signs in through the Google popup and sees the library", async ({ page }) => {
  await page.route(/youtube\.com|ytimg\.com/, (route) => route.abort());
  await page.goto("/");

  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: /Google/ }).click();
  const popup = await opened;
  // A click that comes before both windows finish loading is lost.
  await Promise.all([page.waitForLoadState("networkidle"), popup.waitForLoadState("networkidle")]);
  await popup.getByText("ana@example.com").click();

  await expect(page.getByText("Ana Duarte").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Lindy hop/ }).first()).toBeVisible();
});
