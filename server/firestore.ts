import type { DocumentSnapshot } from "firebase-admin/firestore";
import type { Role, Status } from "../shared/types.ts";

/** A Timestamp in new documents. Old ones also hold ISO strings and `{_seconds}`, so read it with toISOString. */
export type StoredDate = unknown;

export type DanceMove = { id: string; name: string; timestamp: number };

/** A document of `videos`, with its `moves` subcollection read into it. */
export type DanceVideo = {
  id: string;
  youtube_video_id: string;
  youtube_title?: string;
  dance_name: string;
  date?: StoredDate;
  video_length: number;
  number_of_moves: number;
  class_level?: string;
  event?: string;
  description?: string;
  uploaded_by: string;
  created_at: StoredDate;
  updated_at: StoredDate;
  moves?: DanceMove[];
};

/** A document of `users`. Those from before 0.10 also hold `has_event_access`, which stays as it is (docs/adr/0008). */
export type User = {
  id: string;
  firebase_uid: string;
  name: string;
  email: string;
  status: Status;
  role: Role;
  allowed_classes?: string[];
  created_at?: StoredDate;
  updated_at?: StoredDate;
};

/** A document of `audit_logs`. */
export type AuditLogEntry = {
  id: string;
  timestamp: StoredDate;
  user_name: string;
  /** Missing on rows saved before 0.9.0. */
  user_id?: string;
  kind?: string;
  operands?: Record<string, unknown>;
  /** English prose, on rows saved before events had a kind. */
  action?: string;
};

export const fromDoc = <T>(doc: DocumentSnapshot): T => ({ ...doc.data(), id: doc.id }) as T;
