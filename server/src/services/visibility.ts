export interface Viewer {
    role?: string;
    status?: string;
    allowed_classes?: string[];
    has_event_access?: boolean;
}

export interface VideoAccess {
    class_level?: string | null;
    event?: string | null;
}

/** A Public video has no Category. */
function isPublic(video: VideoAccess): boolean {
    return !video.class_level && !video.event;
}

/** A Video with both a Class level and an Event is visible when either matches. */
export function canView(viewer: Viewer | null | undefined, video: VideoAccess): boolean {
    if (!viewer || viewer.status !== 'approved') return false;
    if (viewer.role === 'admin') return true;
    if (isPublic(video)) return true;

    if (video.class_level && (viewer.allowed_classes || []).includes(video.class_level)) return true;
    return Boolean(video.event && viewer.has_event_access);
}

/** An anonymous Viewer is a link-preview crawler and reads Public videos only (ADR-0004). */
export function canRead(viewer: Viewer | null | undefined, video: VideoAccess): boolean {
    return viewer ? canView(viewer, video) : isPublic(video);
}

/** The Videos carrying a Category that are Public once it is replaced; an empty value deletes it. */
export function becomePublic<T extends VideoAccess>(videos: T[], field: keyof VideoAccess, value: string): T[] {
    return videos.filter(video => isPublic({ ...video, [field]: value }));
}

/** Follows a Class level that was renamed, merged or, with an empty value, deleted. */
export function replaceClassLevel(allowed: string[], from: string, to: string): string[] {
    return [...new Set(allowed.map(level => (level === from ? to : level)))].filter(Boolean);
}
