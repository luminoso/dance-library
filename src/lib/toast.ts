import { lazy } from "react";
import type { Kind, Manager } from "@/components/ui/messages";

// Comes after the page, because no message shows before someone has done something. A page that
// cannot load it goes on without messages.
export const Toaster = lazy(() =>
  import("@/components/ui/messages").catch(() => ({ default: () => null })),
);

/** The manager drops what it gets before its list is on the page, so messages wait for that. */
let open!: (manager: Manager) => void;
const manager = new Promise<Manager>((resolve) => (open = resolve));
export const openToasts = (ready: Manager) => open(ready);

const show = (type: Kind, timeout: number) => (description: string) =>
  void manager.then(({ add }) => add({ type, timeout, description }));

/** An error stays longer, because it takes longer to read. Pointing at a message keeps it there. */
export const toast = {
  success: show("success", 4000),
  info: show("info", 4000),
  error: show("error", 10_000),
};
