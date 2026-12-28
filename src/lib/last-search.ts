import type { HistoryState, ParsedLocation } from "@tanstack/react-router";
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

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** Of the entry whose scroll position this one shares. */
    scrollKey?: string;
  }
}

/** The name under which the router keeps the scroll position of a page. */
export const scrollKey = ({ state, href }: ParsedLocation): string =>
  state.scrollKey ?? state.__TSR_key ?? href;

let left: { state: HistoryState; opened?: string } = { state: {} };

/** Remembers which entry of the history the library was left at, and for what. */
export function rememberPlace(from: ParsedLocation, to: ParsedLocation) {
  if (from.pathname === "/" && to.pathname !== "/") {
    left = { state: { scrollKey: scrollKey(from) }, opened: to.href };
  }
}

/** Makes a link to the library open where somebody left it. */
export const wayBack = (): HistoryState => left.state;

/** The link of the card that was opened, when `to` is the library as it was left. */
export const cardLeft = (to: ParsedLocation): HTMLElement | undefined =>
  scrollKey(to) === left.state.scrollKey
    ? Array.from(document.querySelectorAll<HTMLElement>("article a")).find(
        (link) => link.getAttribute("href") === left.opened,
      )
    : undefined;
