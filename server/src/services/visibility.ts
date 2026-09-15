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
export function isPublic(video: VideoAccess): boolean {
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
