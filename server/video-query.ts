import { fold } from "../shared/fold.ts";
import type { EventSummary, Facets } from "../shared/types.ts";
import { isYoutubeVideoId } from "../shared/youtube-id.ts";
import type { DanceVideo } from "./firestore.ts";
import { toISOString } from "./transformers.ts";
import { canView, type Viewer } from "./visibility.ts";

export interface Filter {
  generalSearch?: string;
  danceType?: string;
  move?: string;
  context?: string;
  /** Narrows the videos but not the Facets, which count the whole Library. */
  scope?: "classes";
  sortBy?: string;
}

export interface QueryResult {
  videos: DanceVideo[];
  total: number;
  facets: Facets;
}

const dateOf = (video: DanceVideo) => (video.date ? Date.parse(toISOString(video.date)) : NaN);

const SORT_KEYS = new Map<string, (video: DanceVideo) => number>([
  ["date", dateOf],
  ["videoLength", (video) => video.video_length],
  ["numberOfMoves", (video) => video.number_of_moves],
]);

/** A missing value (a video without a date) is NaN and sorts last in both directions. */
const by =
  (value: (video: DanceVideo) => number, sign: 1 | -1) => (a: DanceVideo, b: DanceVideo) => {
    const [x, y] = [value(a), value(b)];
    if (isNaN(x) || isNaN(y)) return Number(isNaN(x)) - Number(isNaN(y));
    return sign * (x - y);
  };

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

const equalsIgnoreCase = (a: string | undefined | null, b: string) =>
  (a || "").toLowerCase() === b.toLowerCase();

function matches(video: DanceVideo, filter: Filter): boolean {
  const moves = video.moves || [];

  if (filter.generalSearch) {
    const needle = fold(filter.generalSearch);
    const found = [
      video.dance_name,
      video.youtube_title,
      video.description,
      ...moves.map((move) => move.name),
    ].some((text) => fold(text || "").includes(needle));
    if (!found) return false;
  }

  if (filter.danceType && !equalsIgnoreCase(video.dance_name, filter.danceType)) return false;

  const wanted = filter.move;
  if (wanted && !moves.some((move) => equalsIgnoreCase(move.name, wanted))) return false;

  if (filter.context) {
    const separator = filter.context.indexOf(":");
    const type = filter.context.slice(0, separator);
    const value = filter.context.slice(separator + 1);
    if (type === "class") return equalsIgnoreCase(video.class_level, value);
    if (type === "event") return equalsIgnoreCase(video.event, value);
    return false;
  }

  return true;
}

function countBy(videos: DanceVideo[], pick: (video: DanceVideo) => string | undefined | null) {
  const counts = new Map<string, number>();
  for (const video of videos) {
    const name = pick(video);
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count })).sort(byName);
}

function countMoves(videos: DanceVideo[]) {
  const counts = new Map<string, { name: string; dance: string; count: number }>();
  for (const video of videos) {
    for (const name of new Set((video.moves || []).map((move) => move.name))) {
      if (!name) continue;
      const key = `${name}|${video.dance_name}`;
      const entry = counts.get(key) || { name, dance: video.dance_name, count: 0 };
      entry.count++;
      counts.set(key, entry);
    }
  }
  return Array.from(counts.values()).sort((a, b) => byName(a, b) || a.dance.localeCompare(b.dance));
}

/** Facets are cross-filtered: each dimension counts over every other active part of the Filter. */
export function queryVideos(
  allVideos: DanceVideo[],
  viewer: Viewer | null,
  filter: Filter,
  page: number,
  perPage: number,
): QueryResult {
  const visible = allVideos.filter((video) => canView(viewer, video));
  const apply = (override: Partial<Filter>) =>
    visible.filter((video) => matches(video, { ...filter, ...override }));

  const matched = apply({}).filter(
    ({ class_level, event }) => filter.scope !== "classes" || class_level || !event,
  );

  const [sortKey = "", direction] = (filter.sortBy || "").split("_");
  const sortValue = SORT_KEYS.get(sortKey);
  if (sortValue) matched.sort(by(sortValue, direction === "asc" ? 1 : -1));

  const forCategories = apply({ context: "" });

  return {
    videos: matched.slice((page - 1) * perPage, page * perPage),
    total: matched.length,
    facets: {
      dances: countBy(apply({ danceType: "" }), (video) => video.dance_name),
      moves: countMoves(apply({ move: "" })),
      classLevels: countBy(forCategories, (video) => video.class_level),
      events: countBy(forCategories, (video) => video.event),
    },
  };
}

/** Every Event with a Video the viewer may see: newest first, those without a date last, by name. */
export function listEvents(allVideos: DanceVideo[], viewer: Viewer | null): EventSummary[] {
  const newestFirst = by(dateOf, -1);
  const videos = allVideos
    .filter((video) => video.event && canView(viewer, video))
    .sort((a, b) => newestFirst(a, b) || a.event!.localeCompare(b.event!));
  // Upper and lower case are the same to the category filter. Groups keep the order of their first video.
  const groups = Map.groupBy(videos, (video) => video.event!.toLowerCase());
  return Array.from(groups.values(), (group) => {
    const newest = group[0]!;
    const pictured = group.find((video) => isYoutubeVideoId(video.youtube_video_id));
    return {
      name: newest.event!,
      count: group.length,
      date: isNaN(dateOf(newest)) ? undefined : toISOString(newest.date),
      youtubeVideoId: pictured?.youtube_video_id,
      videoId: (pictured ?? newest).id,
      dances: countBy(group, (video) => video.dance_name).map(({ name }) => name),
    };
  });
}
