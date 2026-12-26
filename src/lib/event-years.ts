import type { EventSummary } from "../../shared/types.ts";

/** `year` is missing for the events without a date. */
export type EventYear = { year?: number; events: EventSummary[]; videoCount: number };

/** The events by the year on their card, in the order they come: the server sends the newest first and those without a date last. */
export const eventsByYear = (events: EventSummary[]): EventYear[] =>
  // In UTC, as formatDay writes the date on the card.
  Array.from(
    Map.groupBy(events, ({ date }) => (date ? new Date(date).getUTCFullYear() : undefined)),
    ([year, group]) => ({
      year,
      events: group,
      videoCount: group.reduce((sum, { count }) => sum + count, 0),
    }),
  );
