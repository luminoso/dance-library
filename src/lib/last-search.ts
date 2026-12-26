import { useSyncExternalStore } from "react";
import type { LibrarySearch } from "./search";

let last: LibrarySearch = {};
const listeners = new Set<() => void>();

/** The library page says what it shows, so the way back from a video or the admin pages leads there. */
export function rememberSearch(search: LibrarySearch) {
  last = search;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useLastSearch = (): LibrarySearch => useSyncExternalStore(subscribe, () => last);
