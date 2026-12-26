import {
  test as base,
  expect,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { fakeYouTube } from "./youtube.ts";

export { expect };

type Person = "ana" | "joao" | "rui" | "sofia" | "tiago" | "ines" | "marta";
type OpenOptions = BrowserContextOptions & {
  /** What the browser reports because the test makes it happen, such as a refused request. */
  expected?: RegExp;
  /** Another tab of the browser that has this page, whoever is signed in there. */
  beside?: Page;
};

/** Opens the emulator's Google window, and answers what picks a person in it. */
export async function openGoogle(page: Page) {
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Sign in with Google" }).click();
  const popup = await opened;
  // The window hands its answer to this frame, and the first click is lost when it comes earlier.
  await page
    .frameLocator("iframe[src*='/emulator/auth/iframe']")
    .locator("html")
    .waitFor({ state: "attached" });
  await popup.waitForLoadState("load");
  return (name: string) => popup.getByText(`${name}@example.com`).click();
}

export const signInWithGoogle = async (page: Page, name: string) => (await openGoogle(page))(name);

type State = Awaited<ReturnType<BrowserContext["storageState"]>>;
const signedIn = new Map<Person, State>();
/** A browser where somebody chose English, because the tests look for English texts. */
const choseEnglish: State = {
  cookies: [],
  origins: [
    { origin: "http://localhost:3100", localStorage: [{ name: "language", value: "en-GB" }] },
  ],
};

export const test = base.extend<{
  /** A browser of its own for one person, or for a guest, on the library's home page. */
  open: (person: Person | "guest", options?: OpenOptions) => Promise<Page>;
}>({
  open: async ({ browser }, provide) => {
    const contexts: BrowserContext[] = [];
    const problems: string[] = [];

    const newPage = async ({ expected, beside, ...options }: OpenOptions = {}) => {
      const context = beside?.context() ?? (await browser.newContext(options));
      if (!beside) {
        contexts.push(context);
        await fakeYouTube(context);
      }
      const page = await context.newPage();
      // Chromium also writes what the content security policy blocks to the console.
      page.on("console", (message) => {
        const line = `${message.text()} ${message.location().url}`;
        if (["error", "warning"].includes(message.type()) && !expected?.test(line)) {
          problems.push(line);
        }
      });
      page.on("pageerror", (error) => void problems.push(String(error)));
      return page;
    };

    await provide(async (person, options) => {
      if (person !== "guest" && !signedIn.has(person)) {
        const page = await newPage({ storageState: choseEnglish });
        await page.goto("/");
        await signInWithGoogle(page, person);
        await expect(page.getByRole("heading", { name: "Sign in to the library" })).toBeHidden();
        signedIn.set(person, await page.context().storageState({ indexedDB: true }));
      }
      const storageState = person === "guest" ? choseEnglish : signedIn.get(person);
      const page = await newPage({ storageState, ...options });
      await page.goto("/");
      return page;
    });

    // Before the contexts close, or Playwright would drop their traces as those of a test that passed.
    expect.soft(problems, "errors and warnings in the browser's console").toEqual([]);
    await Promise.all(contexts.map((context) => context.close()));
  },
});
