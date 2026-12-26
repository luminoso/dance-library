import assert from "node:assert/strict";
import test from "node:test";
import { provesEmail } from "../server/proves-email.ts";

const rows: [string, Parameters<typeof provesEmail>[0], boolean][] = [
  [
    "a verified Google sign-in",
    { email_verified: true, firebase: { sign_in_provider: "google.com" } },
    true,
  ],
  [
    "an unverified Google email",
    { email_verified: false, firebase: { sign_in_provider: "google.com" } },
    false,
  ],
  ["a token without the verified claim", { firebase: { sign_in_provider: "google.com" } }, false],
  [
    "a verified password account",
    { email_verified: true, firebase: { sign_in_provider: "password" } },
    false,
  ],
  ["a token without a provider", { email_verified: true }, false],
];

for (const [name, token, expected] of rows) {
  test(`${name} ${expected ? "proves" : "does not prove"} the email`, () => {
    assert.equal(provesEmail(token), expected);
  });
}
