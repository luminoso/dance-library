import { lazy } from "react";
import type { Kind } from "@/components/ui/messages";

// Comes after the page: no message shows before someone has done something.
const load = () => import("@/components/ui/messages");
export const Toaster = lazy(async () => ({ default: (await load()).Messages }));

const show = (type: Kind, timeout: number) => (description: string) =>
  void load().then(({ manager }) =>
    manager.add({ type, timeout, description, priority: type === "error" ? "high" : "low" }),
  );

/** An error stays longer, because it takes longer to read. Pointing at a message keeps it there. */
export const toast = {
  success: show("success", 4000),
  info: show("info", 4000),
  error: show("error", 10_000),
};
