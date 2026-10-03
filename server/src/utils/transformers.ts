import { User } from '../services/userService';
import { AuditLogEntry } from '../services/auditService';
import { DanceMove, DanceVideo } from '../services/videoService';

/**
 * Transform User from database snake_case to frontend camelCase
 */
export function transformUser(user: User): any {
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
export function toISOString(timestamp: any): string {
    if (!timestamp) return new Date().toISOString();

    // If it's already a string, return it
    if (typeof timestamp === 'string') return timestamp;

    // If it's a Firestore Timestamp object with toDate()
    if (timestamp.toDate && typeof timestamp.toDate === 'function') {
        return timestamp.toDate().toISOString();
    }

    // If it's a Firestore Timestamp object with _seconds
    if (timestamp._seconds !== undefined) {
        return new Date(timestamp._seconds * 1000).toISOString();
    }

    // If it has seconds property
    if (timestamp.seconds !== undefined) {
        return new Date(timestamp.seconds * 1000).toISOString();
    }

    // Fallback: try to create a Date from it
    return new Date(timestamp).toISOString();
}

/**
 * Transform AuditLogEntry from database snake_case to frontend camelCase
 */
export function transformAuditEntry(entry: AuditLogEntry): any {
    return {
        id: entry.id,
        timestamp: toISOString(entry.timestamp),
        userName: entry.user_name,
        kind: entry.kind,
        operands: entry.operands,
        action: entry.action
    };
}

/** Mirrors the DanceVideo interface the client declares in types.ts at the repo root. */
export interface WireVideo {
    id: string;
    youtubeVideoId: string;
    title?: string;
    danceName: string;
    date?: string;
    dateAdded: string;
    videoLength: number;
    numberOfMoves: number;
    moves: DanceMove[];
    classLevel?: string;
    event?: string;
    description?: string;
    uploadedBy: string;
    createdAt: string;
    updatedAt: string;
}

/**
 * Transform DanceVideo from database snake_case to frontend camelCase
 */
export function transformVideo(video: DanceVideo): WireVideo {
    return {
        id: video.id,
        youtubeVideoId: video.youtube_video_id,
        title: video.youtube_title || undefined,
        danceName: video.dance_name,
        // toISOString stamps today for falsy input, which would invent a class date.
        date: video.date ? toISOString(video.date) : undefined,
        dateAdded: toISOString(video.date_added),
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
