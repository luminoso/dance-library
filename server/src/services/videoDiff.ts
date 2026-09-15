import { DanceMove, DanceVideo } from './videoService';
import { toISOString } from '../utils/transformers';

export interface VideoChange {
    field: string;
    from: string;
    to: string;
}

const asDate = (value: unknown): string => (value ? toISOString(value) : '');

const label = (move: DanceMove): string => `${move.name} (${move.timestamp}s)`;

const scalars: [string, (video: DanceVideo) => string][] = [
    ['youtubeVideoId', v => v.youtube_video_id || ''],
    ['danceName', v => v.dance_name || ''],
    ['date', v => asDate(v.date)],
    ['dateAdded', v => asDate(v.date_added)],
    ['videoLength', v => String(v.video_length ?? '')],
    ['classLevel', v => v.class_level || ''],
    ['event', v => v.event || ''],
    ['description', v => v.description || '']
];

/** Every field a change is reported for; anything absent here (ids, timestamps, move counts) is derived. */
export function diffVideo(before: DanceVideo, after: DanceVideo): VideoChange[] {
    const changes: VideoChange[] = scalars
        .map(([field, read]) => ({ field, from: read(before), to: read(after) }))
        .filter(change => change.from !== change.to);

    const removed = [...(before.moves || [])];
    const added = [...(after.moves || [])];

    const take = (pool: DanceMove[], match: (candidate: DanceMove) => boolean): DanceMove | undefined => {
        const index = pool.findIndex(match);
        return index === -1 ? undefined : pool.splice(index, 1)[0];
    };

    for (const move of [...added]) {
        const same = take(removed, m => m.name === move.name);
        if (!same) continue;
        take(added, m => m === move);
        if (same.timestamp !== move.timestamp) {
            changes.push({ field: 'moveRetimed', from: label(same), to: label(move) });
        }
    }

    for (const move of [...added]) {
        const same = take(removed, m => m.timestamp === move.timestamp);
        if (!same) continue;
        take(added, m => m === move);
        changes.push({ field: 'moveRenamed', from: same.name, to: move.name });
    }

    for (const move of added) {
        changes.push({ field: 'moveAdded', from: '', to: label(move) });
    }
    for (const move of removed) {
        changes.push({ field: 'moveRemoved', from: label(move), to: '' });
    }

    return changes;
}
