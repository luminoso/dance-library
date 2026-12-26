import { VIDEO_SORTS, type VideoQuery, type VideoSort } from "../../shared/types.ts";

/** What the address of the library can hold. A value left out is the default. */
export type LibrarySearch = {
  q?: string;
  dance?: string;
  move?: string;
  /** `class:<class level>` or `event:<event>`. */
  category?: string;
  sort?: VideoSort;
  page?: number;
};

export const DEFAULT_SORT: VideoSort = "date_desc";
export const VIDEOS_PER_PAGE = 24;

/** A name goes back exactly as the library gave it, outer spaces included, so nothing is trimmed here. */
const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value : undefined;

const wholeNumber = (value: unknown): number | undefined =>
  /^\d{1,6}$/.test(String(value)) ? Number(value) : undefined;

/** Keeps the keys that say something, so a default never shows in the address. */
const compact = <T extends object>(values: T): T =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as T;

export function librarySearch(raw: Record<string, unknown>): LibrarySearch {
  const category = text(raw.category);
  const sort = VIDEO_SORTS.find((name) => name === raw.sort);
  const page = wholeNumber(raw.page) ?? 1;
  return compact({
    q: text(raw.q)?.trim(),
    dance: text(raw.dance),
    move: text(raw.move),
    category: category && /^(class|event):./.test(category) ? category : undefined,
    sort: sort === DEFAULT_SORT ? undefined : sort,
    page: page > 1 ? page : undefined,
  });
}

/** `t` is the second the video opens at. */
export const videoSearch = (raw: Record<string, unknown>): { t?: number } =>
  compact({ t: wholeNumber(raw.t) || undefined });

/** Whether a filter narrows the library. The order and the page do not. */
export const isFiltered = ({ q, dance, move, category }: LibrarySearch): boolean =>
  Boolean(q || dance || move || category);

export const toVideoQuery = (search: LibrarySearch): VideoQuery => ({
  generalSearch: search.q,
  danceType: search.dance,
  move: search.move,
  context: search.category,
  sortBy: search.sort,
  page: search.page ?? 1,
  perPage: VIDEOS_PER_PAGE,
});

export const clampPage = (page: number, total: number, perPage: number): number =>
  Math.min(page, Math.max(1, Math.ceil(total / perPage)));

// The router's own pair writes values as JSON, so a class level named 1 would show as %221%22.
export const parseSearch = (query: string): Record<string, string> =>
  Object.fromEntries(new URLSearchParams(query));

export function stringifySearch(search: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query && `?${query}`;
}
