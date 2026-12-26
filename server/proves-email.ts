/** Whether a sign-in proves its email address, so it may take over the User stored under that address. */
export function provesEmail(token: {
  email_verified?: boolean;
  firebase?: { sign_in_provider?: string };
}): boolean {
  return token.email_verified === true && token.firebase?.sign_in_provider === "google.com";
}
