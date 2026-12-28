import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  AuditEvent,
  CategoryType,
  EventsResponse,
  Facets,
  Page,
  StatsPeriod,
  StatsResponse,
  TagType,
  User,
  Video,
  VideosResponse,
} from "@shared/types";
import { api } from "./api";
import { stringifySearch, toVideoQuery, type LibrarySearch } from "./search";

/** The way back from a video finds its list still here, and keeps its place in it, however long the video was. */
const LIST_GC_MS = 60 * 60_000;

export const videosQuery = (search: LibrarySearch) => {
  const query = toVideoQuery(search);
  return queryOptions({
    queryKey: ["videos", query] as const,
    queryFn: ({ signal }) => api<VideosResponse>(`/videos${stringifySearch(query)}`, { signal }),
    gcTime: LIST_GC_MS,
    // The grid stays while the next filter loads, unless its videos are of another event, level or tab.
    placeholderData: (previous, last) => {
      const before = last?.queryKey[1];
      return before?.context === query.context && before?.scope === query.scope
        ? previous
        : undefined;
    },
  });
};

export const eventsQuery = queryOptions({
  queryKey: ["events"],
  queryFn: ({ signal }) => api<EventsResponse>("/events", { signal }),
  gcTime: LIST_GC_MS,
});

export const videoQuery = (id: string, queryClient: QueryClient) =>
  queryOptions({
    queryKey: ["video", id],
    queryFn: ({ signal }) => api<Video>(`/videos/${encodeURIComponent(id)}`, { signal }),
    // A video opened from a card is already here, so the page shows it at once and checks it after.
    placeholderData: () =>
      queryClient
        .getQueriesData<VideosResponse>({ queryKey: ["videos"] })
        .flatMap(([, videos]) => videos?.paginatedVideos.data ?? [])
        .find((video) => video.id === id),
  });

export const taxonomyQuery = queryOptions({
  queryKey: ["taxonomy"],
  queryFn: ({ signal }) => api<Facets>("/videos/taxonomy", { signal }),
});

export const usersQuery = queryOptions({
  queryKey: ["users"],
  queryFn: ({ signal }) => api<Page<User>>("/users", { signal }),
});

// shortcut: the log is filtered in the browser over its newest 1000 events, move the filters to the server past that.
export const auditQuery = queryOptions({
  queryKey: ["audit"],
  queryFn: ({ signal }) => api<Page<AuditEvent>>("/audit?page=1&perPage=1000", { signal }),
});

export const statsQuery = (period: StatsPeriod) =>
  queryOptions({
    queryKey: ["stats", period],
    queryFn: ({ signal }) => api<StatsResponse>(`/stats${stringifySearch({ period })}`, { signal }),
    placeholderData: keepPreviousData,
  });

/**
 * One write to the library. A renamed dance changes videos, filters and the audit log, and a deleted
 * class level changes users too, so every list on screen reads again before the write counts as done.
 */
export function useWrite<Input = void, Output = unknown>(write: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

/** The four kinds of names an admin keeps tidy. Tags and categories have a set of routes each. */
export type NameKind = TagType | CategoryType;
export type Name = { name: string; count: number; dance?: string };

export const isTag = (kind: NameKind): kind is TagType => kind === "dance" || kind === "move";
const route = (kind: NameKind) => `/manage/${isTag(kind) ? "tags" : "categories"}`;
/** A move changes in its own dance only. */
const scope = (kind: NameKind, { dance }: Name) =>
  isTag(kind) ? { tagType: kind, dance } : { categoryType: kind };

export const renameName = (kind: NameKind, item: Name, newName: string) =>
  api(`${route(kind)}/rename`, {
    method: "PUT",
    body: { ...scope(kind, item), oldName: item.name, newName },
  });

export const mergeName = (kind: NameKind, item: Name, targetName: string) =>
  api(`${route(kind)}/merge`, {
    method: "POST",
    body: { ...scope(kind, item), sourceName: item.name, targetName },
  });

export const deleteName = (kind: NameKind, item: Name, makePublic: boolean) =>
  api(
    `${route(kind)}/${kind}/${encodeURIComponent(item.name)}${stringifySearch({
      dance: item.dance,
      makePublic: makePublic || undefined,
    })}`,
    { method: "DELETE" },
  );
