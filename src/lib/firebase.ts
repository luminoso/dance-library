import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";
import type { AppConfig } from "@shared/types";
import { ApiError } from "./errors";

/** What the server says about this installation. Set by `connect`, before anything renders. */
export let appConfig: AppConfig;
let auth: Auth;

export async function connect(): Promise<void> {
  const response = await fetch("/api/config");
  if (!response.ok) throw new ApiError(response.status);
  appConfig = (await response.json()) as AppConfig;
  auth = getAuth(initializeApp(appConfig.firebase));
  if (appConfig.authEmulator) {
    // The banner it would add covers the foot of every page.
    connectAuthEmulator(auth, appConfig.authEmulator, { disableWarnings: true });
  }
}

export const watchAccount = (onChange: (account: User | null) => void) =>
  onAuthStateChanged(auth, onChange);

export async function openGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  // Without the chooser a signed-in browser reuses its account, and "Use another account" could not switch.
  // Google's own window takes its language from `hl`. Firebase leaves auth.languageCode out of it.
  provider.setCustomParameters({ prompt: "select_account", hl: document.documentElement.lang });
  return (await signInWithPopup(auth, provider)).user;
}

export const leaveGoogle = () => signOut(auth);

export async function idToken(): Promise<string | undefined> {
  try {
    return await auth.currentUser?.getIdToken();
  } catch (error) {
    throw new ApiError(firebaseCode(error) === "auth/network-request-failed" ? 0 : 401);
  }
}

export const firebaseCode = (error: unknown): string =>
  error instanceof Error && "code" in error ? String(error.code) : "";
