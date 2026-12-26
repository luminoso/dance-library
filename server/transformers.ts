import type { AuditEvent, User as WireUser, Video } from '../shared/types.ts';
import type { User } from './legacy/services/userService.ts';
import type { AuditLogEntry } from './legacy/services/auditService.ts';
import type { DanceVideo } from './legacy/services/videoService.ts';

/**
 * Transform User from database snake_case to frontend camelCase
 */
export function transformUser(user: User): WireUser {
    return {
        id: user.id,
        firebaseUid: user.firebase_uid,
        name: user.name,
        email: user.email,
        status: user.status,
        role: user.role,
        allowedClasses: user.allowed_classes || [],
        hasEventAccess: user.has_event_access || false,
        createdAt: user.created_at ? toISOString(user.created_at) : '',
        updatedAt: toISOString(user.updated_at)
    };
}

/**
 * Helper to convert Firestore Timestamp to ISO string
 */
export function toISOString(timestamp: unknown): string {
    if (!timestamp) return new Date().toISOString();
    if (typeof timestamp === 'string') return timestamp;

    const stamp = timestamp as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof stamp.toDate === 'function') return stamp.toDate().toISOString();

    const seconds = stamp._seconds ?? stamp.seconds;
    if (seconds !== undefined) return new Date(seconds * 1000).toISOString();

    return new Date(timestamp as number | Date).toISOString();
}

/**
 * Transform AuditLogEntry from database snake_case to frontend camelCase
 */
export function transformAuditEntry(entry: AuditLogEntry): AuditEvent {
    return {
        id: entry.id,
        timestamp: toISOString(entry.timestamp),
        userName: entry.user_name,
        kind: entry.kind,
        operands: entry.operands,
        action: entry.action
    };
}

/**
 * Transform DanceVideo from database snake_case to frontend camelCase
 */
export function transformVideo(video: DanceVideo): Video {
    return {
        id: video.id,
        youtubeVideoId: video.youtube_video_id,
        title: video.youtube_title || undefined,
        danceName: video.dance_name,
        // toISOString stamps today for falsy input, which would invent a class date.
        date: video.date ? toISOString(video.date) : undefined,
        videoLength: video.video_length,
        numberOfMoves: video.number_of_moves,
        classLevel: video.class_level || undefined,
        event: video.event || undefined,
        description: video.description,
        uploadedBy: video.uploaded_by,
        createdAt: toISOString(video.created_at),
        updatedAt: toISOString(video.updated_at),
        moves: video.moves || []
    };
}
