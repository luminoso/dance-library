// Apart from the components that use them, which only the admin pages load.

/** The one look of a tab, shared by links, toggles and tabs. `box` holds its size and layout. */
export const tabClass = (isActive: boolean, box = "") =>
  `border-b-2 text-small font-semibold transition ${box} ${
    isActive ? "border-signal text-signal" : "border-transparent text-ink-muted hover:text-ink"
  }`;

/** The link above a page's heading that leads to where it was opened from. */
export const BACK_LINK_CLASS =
  "flex min-h-11 w-fit items-center gap-2 text-small text-ink-muted transition hover:text-ink lg:min-h-0";

/** The hairline is painted inside the row, so the active tab's rule sits on it without overflowing. */
export const TAB_ROW_CLASS = "shadow-[inset_0_-1px_0_var(--color-hairline)]";

/** What every surface that opens from a button looks like. */
export const POPUP_CLASS =
  "min-w-40 rounded-control border border-hairline bg-raised py-1 shadow-overlay outline-hidden transition duration-entrance starting:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-(--duration-state)";
