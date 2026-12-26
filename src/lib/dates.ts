/** The date of a video is a day, kept as the start of that day in UTC, so it reads the same in every time zone. */
export const formatDay = (
  date: string,
  language: string,
  options?: Intl.DateTimeFormatOptions,
): string => new Date(date).toLocaleDateString(language, { ...options, timeZone: "UTC" });

/** A moment to the minute, in the time zone of whoever reads it. */
export const formatMoment = (date: string, language: string): string =>
  new Date(date).toLocaleString(language, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** Today where the person is, as a date field wants it. */
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
