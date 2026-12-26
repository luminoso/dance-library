import type { DanceVideo } from './videoService';
import { canView, Viewer } from './visibility';

export interface Filter {
    generalSearch?: string;
    danceType?: string;
    move?: string;
    context?: string;
    sortBy?: string;
}

export interface Facets {
    dances: { name: string; count: number }[];
    moves: { name: string; dance: string; count: number }[];
    classLevels: { name: string; count: number }[];
    events: { name: string; count: number }[];
}

export interface QueryResult {
    videos: DanceVideo[];
    total: number;
    facets: Facets;
}

const SORT_KEYS = new Map<string, (video: DanceVideo) => number>([
    ['date', video => Date.parse(video.date)],
    ['videoLength', video => video.video_length],
    ['numberOfMoves', video => video.number_of_moves],
]);

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

const equalsIgnoreCase = (a: string | undefined | null, b: string) => (a || '').toLowerCase() === b.toLowerCase();

function matches(video: DanceVideo, filter: Filter): boolean {
    const moves = video.moves || [];

    if (filter.generalSearch) {
        const needle = filter.generalSearch.toLowerCase();
        const found = video.dance_name.toLowerCase().includes(needle)
            || (video.youtube_title || '').toLowerCase().includes(needle)
            || (video.description || '').toLowerCase().includes(needle)
            || moves.some(move => move.name.toLowerCase().includes(needle));
        if (!found) return false;
    }

    if (filter.danceType && !equalsIgnoreCase(video.dance_name, filter.danceType)) return false;

    const wanted = filter.move;
    if (wanted && !moves.some(move => equalsIgnoreCase(move.name, wanted))) return false;

    if (filter.context) {
        const separator = filter.context.indexOf(':');
        const type = filter.context.slice(0, separator);
        const value = filter.context.slice(separator + 1);
        if (type === 'class') return equalsIgnoreCase(video.class_level, value);
        if (type === 'event') return equalsIgnoreCase(video.event, value);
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
        for (const name of new Set((video.moves || []).map(move => move.name))) {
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
    perPage: number
): QueryResult {
    const visible = allVideos.filter(video => canView(viewer, video));
    const apply = (override: Partial<Filter>) => visible.filter(video => matches(video, { ...filter, ...override }));

    const matched = apply({});

    const [sortKey, direction] = (filter.sortBy || '').split('_');
    const sortValue = SORT_KEYS.get(sortKey);
    if (sortValue) {
        const sign = direction === 'asc' ? 1 : -1;
        // A missing value (a video without a class date) is NaN and sorts last in both directions.
        matched.sort((a, b) => {
            const x = sortValue(a), y = sortValue(b);
            if (isNaN(x) || isNaN(y)) return Number(isNaN(x)) - Number(isNaN(y));
            return sign * (x - y);
        });
    }

    const forCategories = apply({ context: '' });

    return {
        videos: matched.slice((page - 1) * perPage, page * perPage),
        total: matched.length,
        facets: {
            dances: countBy(apply({ danceType: '' }), video => video.dance_name),
            moves: countMoves(apply({ move: '' })),
            classLevels: countBy(forCategories, video => video.class_level),
            events: countBy(forCategories, video => video.event),
        },
    };
}
