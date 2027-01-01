import { expect, openGoogle, signInWithGoogle, test } from "./library.ts";
import firebase from "./firebase.json" with { type: "json" };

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
  await admin.getByRole("link", { name: /^Users/ }).click();
  await admin.getByRole("button", { name: "Actions for Tiago Nunes" }).click();
  await admin.getByRole("menuitem", { name: "Approve" }).click();
  await expect(admin.getByText("Tiago Nunes can now open the library.")).toBeVisible();
  const access = admin.getByRole("dialog", { name: "Manage access for Tiago Nunes" });
  await access.getByLabel("Iniciação").check();
  await access.getByRole("button", { name: "Save" }).click();
  await expect(admin.getByText("Changes saved.")).toBeVisible();
  await expect(admin.getByRole("heading", { name: "Manage users" })).toBeFocused();

  await page.getByRole("button", { name: "Check again" }).click();
  await page.getByRole("link", { name: "Classes" }).click();
  await expect(page.getByRole("link", { name: "Lindy hop: Iniciação, sessão 5" })).toBeVisible();
});

test("an English browser gets Portuguese until somebody chooses English", async ({ open }) => {
  const page = await open("guest", { storageState: undefined });
  const html = page.locator("html");
  expect(await page.evaluate(() => navigator.language)).toBe("en-GB");
  await expect(page.getByRole("heading", { name: "Inicie sessão na biblioteca" })).toBeVisible();
  await expect(html).toHaveAttribute("lang", "pt-PT");
  await page.getByRole("link", { name: "Política de privacidade" }).click();
  await expect(page.getByRole("heading", { name: "Política de privacidade" })).toBeVisible();
  await expect(page).toHaveTitle(/^Política de privacidade/);

  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  await expect(html).toHaveAttribute("lang", "en-GB");
});

test("the footer leads to the About page without signing in", async ({ open }) => {
  const page = await open("guest");
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByRole("heading", { name: "About the library" })).toBeVisible();
  for (const [name, href] of [
    ["luminoso.page", "https://luminoso.page"],
    ["Source code on GitHub", "https://github.com/luminoso/dance-library"],
  ] as const) {
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", href);
  }
});

test("a first sign-in with a second tab open signs in both", async ({ open, request }) => {
  const google = {
    sub: "nuno",
    email: "nuno@example.com",
    email_verified: true,
    name: "Nuno Reis",
  };
  await request.post(
    `http://127.0.0.1:${firebase.emulators.auth.port}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo`,
    {
      data: {
        postBody: `id_token=${JSON.stringify(google)}&providerId=google.com`,
        requestUri: "http://localhost",
      },
    },
  );
  const waiting = { name: "Your account is waiting for approval" };
  const first = await open("guest");
  const second = await open("guest", { beside: first, expected: /status of 401 .*\/auth\/me$/ });
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await first.route("**/api/auth/login", async (route) => {
    await released;
    await route.continue();
  });

  await signInWithGoogle(first, "nuno");
  await expect(second.getByRole("heading", waiting)).toBeVisible();
  release();
  await expect(first.getByRole("heading", waiting)).toBeVisible();
});

test("a tab shows nothing of the person before when another tab signs in somebody else", async ({
  open,
}) => {
  const page = await open("guest");
  const other = await open("guest", { beside: page });
  const pickInOther = await openGoogle(other);

  await signInWithGoogle(page, "sofia");
  await expect(page.getByText("Sofia Leal", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Classes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Classes" })).toBeVisible();
  await expect(page.getByRole("article").first()).toBeVisible();
  // For a class level that Sofia has no access to.
  const video = page.getByRole("link", { name: "Lindy hop: Iniciação, sessão 5" });
  await expect(video).toHaveCount(0);

  await pickInOther("ana");
  await expect(page.getByText("Ana Duarte", { exact: true })).toBeVisible();
  await expect(video).toBeVisible();
});

test("a deleted account is signed out, and does not sign up again by itself", async ({ open }) => {
  const page = await open("rui", { expected: /status of 401 .*\/auth\/me$/ });
  await expect(page.getByRole("article").first()).toBeVisible();
  let signUps = 0;
  await page.route("**/api/auth/login", (route) => {
    signUps++;
    return route.continue();
  });
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({ status: 401, json: { message: "No such user", code: "signed_out" } }),
  );
  await page.clock.setFixedTime(Date.now() + 2 * 60_000);
  await page.reload();
  await expect(page.getByText("You were signed out. Sign in again to continue.")).toBeVisible();
  expect(signUps).toBe(0);
});

test("signing out shows at once that it began, and does not wait for a library that is silent", async ({
  open,
}) => {
  const page = await open("rui");
  let calls = 0;
  // Never answered.
  await page.route("**/api/auth/logout", () => void calls++);
  const signOut = page.getByRole("button", { name: "Sign out" });
  await signOut.dblclick();
  await expect(signOut).toBeHidden({ timeout: 1000 });
  await expect(page.getByRole("heading", { name: "Sign in to the library" })).toBeVisible({
    timeout: 10_000,
  });
  expect(calls).toBe(1);
});
