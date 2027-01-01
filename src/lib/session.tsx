import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User as GoogleAccount } from "firebase/auth";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { LoginResponse, MeResponse, User } from "@shared/types";
import { toast } from "./toast";
import { api } from "./api";
import { errorKey, hasCode } from "./errors";
import { firebaseCode, leaveGoogle, openGoogle, watchAccount } from "./firebase";
import { useI18n } from "./i18n";

export type Session =
  | { state: "loading" }
  /** There is a session, but the library could not say whose. */
  | { state: "failed"; error: Error }
  | { state: "signed_out"; notice?: "pending" | "rejected" | "expired" }
  | { state: "signed_in"; user: User };

type SessionContext = {
  session: Session;
  /** The Google window is done and the library is being asked. */
  isEntering: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Reads the user again. */
  checkAgain: () => Promise<void>;
};

const SessionContext = createContext<SessionContext | null>(null);

const POPUP_TEXT: Record<string, string> = {
  "auth/popup-closed-by-user": "login.cancelled",
  "auth/popup-blocked": "login.popupBlocked",
  "auth/network-request-failed": "errors.unreachable",
};

/** Makes the user on a first sign-in, and is safe to repeat. */
const enter = (name: string | null | undefined, signal?: AbortSignal) =>
  api<LoginResponse>("/auth/login", { method: "POST", body: { name: name ?? undefined }, signal });

export function SessionProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  // undefined until Firebase has looked for a saved session.
  const [account, setAccount] = useState<GoogleAccount | null>();
  const [signingIn, setSigningIn] = useState<"google" | "library">();
  const [isExpired, setIsExpired] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  // State is a render late for a second press.
  const leaving = useRef(false);

  const lastUid = useRef<string>(undefined);
  useEffect(
    () =>
      watchAccount((next) => {
        // Nothing one person loaded may show to the next, who can also come straight from another tab.
        if (next?.uid !== lastUid.current) queryClient.clear();
        lastUid.current = next?.uid;
        setAccount(next);
      }),
    [queryClient],
  );

  const me = useQuery({
    queryKey: ["me", account?.uid],
    queryFn: async ({ signal }) => {
      try {
        return await api<MeResponse>("/auth/me", { signal });
      } catch (error) {
        // Somebody new whose first sign-in is still on its way, in another tab. Leaving would sign that one out too.
        // Later than that the account was deleted, and only a person signs up again.
        const signedInAt = Date.parse(account?.metadata.lastSignInTime ?? "");
        const isNew = Date.now() - signedInAt < 60_000;
        if (!isNew || !hasCode(error, "signed_out")) throw error;
        return await enter(account?.displayName, signal);
      }
    },
    enabled: Boolean(account) && !signingIn,
  });

  useEffect(() => {
    const check = (error: unknown) => {
      if (hasCode(error, "signed_out")) {
        setIsExpired(true);
        void leaveGoogle();
      } else if (hasCode(error, "not_approved") || hasCode(error, "not_admin")) {
        // An admin changed this user while the page was open.
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    };
    const stops = [
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") check(event.action.error);
      }),
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") check(event.action.error);
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [queryClient]);

  const signIn = async () => {
    setSigningIn("google");
    try {
      const chosen = await openGoogle();
      setSigningIn("library");
      const { user } = await enter(chosen.displayName);
      queryClient.setQueryData<MeResponse>(["me", chosen.uid], { user });
      if (user.status === "approved") toast.success(t("login.success", { name: user.name }));
      setIsExpired(false);
    } catch (error) {
      const code = firebaseCode(error);
      // The button was pressed again, and that newer window goes on.
      if (code === "auth/cancelled-popup-request") return;
      toast.error(
        t(POPUP_TEXT[code] ?? (code.startsWith("auth/") ? "login.failed" : errorKey(error))),
      );
      await leaveGoogle();
    }
    setSigningIn(undefined);
  };

  const signOut = async () => {
    if (leaving.current) return;
    leaving.current = true;
    try {
      // The library records it, which takes the token that leaving gives up. Leaving works without it, and does not wait long.
      if (me.data?.user.status === "approved") {
        setIsLeaving(true);
        await Promise.race([
          api("/auth/logout", { method: "POST" }).catch(() => undefined),
          new Promise((done) => setTimeout(done, 3000)),
        ]);
      }
      setIsExpired(false);
      await leaveGoogle();
    } finally {
      leaving.current = false;
      setIsLeaving(false);
    }
  };

  const checkAgain = async () => {
    const { data, error } = await me.refetch();
    if (error) toast.error(t(errorKey(error)));
    else if (data?.user.status === "pending") toast.info(t("login.stillPending"));
  };

  const session = ((): Session => {
    if (account === undefined || isLeaving) return { state: "loading" };
    if (!account || signingIn) {
      return { state: "signed_out", notice: isExpired ? "expired" : undefined };
    }
    if (me.data) {
      const { user } = me.data;
      return user.status === "approved"
        ? { state: "signed_in", user }
        : { state: "signed_out", notice: user.status };
    }
    // A refused session is on its way out: see check above.
    if (me.error && !hasCode(me.error, "signed_out")) return { state: "failed", error: me.error };
    return { state: "loading" };
  })();

  return (
    <SessionContext
      value={{ session, isEntering: signingIn === "library", signIn, signOut, checkAgain }}
    >
      {children}
    </SessionContext>
  );
}

export function useSession(): SessionContext {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession needs a SessionProvider above it");
  return value;
}

/** The signed-in user. Only for what renders inside the signed-in pages. */
export function useUser(): User {
  const { session } = useSession();
  if (session.state !== "signed_in") throw new Error("useUser needs a signed-in session");
  return session.user;
}
