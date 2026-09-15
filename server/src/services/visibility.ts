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

/** A Video with both a Class level and an Event is visible when either matches. */
export function canView(viewer: Viewer | null | undefined, video: VideoAccess): boolean {
    if (!viewer || viewer.status !== 'approved') return false;
    if (viewer.role === 'admin') return true;

    const classLevel = video.class_level || '';
    const event = video.event || '';
    if (!classLevel && !event) return true;

    if (classLevel && (viewer.allowed_classes || []).includes(classLevel)) return true;
    return Boolean(event && viewer.has_event_access);
}
