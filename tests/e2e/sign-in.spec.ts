import { expect, signInWithGoogle, test } from "./library.ts";

test("somebody new waits, checks again, and gets in once an admin approves", async ({ open }) => {
  const page = await open("guest");
  await expect(page.getByRole("heading", { name: "Sign in to the library" })).toBeVisible();
  await signInWithGoogle(page, "tiago");
  await expect(
    page.getByRole("heading", { name: "Your account is waiting for approval" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByText("Your account is still waiting for approval.")).toBeVisible();

  const admin = await open("ana");
  await admin.getByRole("link", { name: /^Admin/ }).click();
  await admin.getByRole("link", { name: /^Manage users/ }).click();
  await admin.getByRole("button", { name: "Actions for Tiago Nunes" }).click();
  await admin.getByRole("menuitem", { name: "Approve" }).click();
  await expect(admin.getByText("Tiago Nunes can now open the library.")).toBeVisible();

  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByLabel("Search anything")).toBeVisible();
});

test("the language is the browser's at first, and then the one that was picked", async ({
  open,
}) => {
  const portuguese = await open("guest", { locale: "pt-PT" });
  await expect(
    portuguese.getByRole("heading", { name: "Inicie sessão na biblioteca" }),
  ).toBeVisible();

  const page = await open("guest");
  await expect(page.getByRole("heading", { name: "Sign in to the library" })).toBeVisible();
  await page.getByRole("button", { name: "PT" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Inicie sessão na biblioteca" })).toBeVisible();
  await page.getByRole("link", { name: "Política de privacidade" }).click();
  await expect(page.getByRole("heading", { name: "Política de privacidade" })).toBeVisible();
  await expect(page).toHaveTitle(/^Política de privacidade/);
});
