export type Role = "user" | "admin";
export type Status = "pending" | "approved" | "rejected";
export type TagType = "dance" | "move";
export type CategoryType = "class" | "event";

export type Move = {
  id: string;
  name: string;
  /** Seconds from the start of the video. */
  timestamp: number;
};

export type Video = {
  id: string;
  youtubeVideoId: string;
  /** The YouTube title. Missing when YouTube gave none. */
  title?: string;
  danceName: string;
  /** ISO date or date-time of the class or event. Missing on some old videos. */
  date?: string;
  /** In seconds. */
  videoLength: number;
  numberOfMoves: number;
  /** In no particular order. */
  moves: Move[];
  classLevel?: string;
  event?: string;
  description?: string;
  /** User ID. */
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
};

export type User = {
  id: string;
  firebaseUid: string;
  name: string;
  email: string;
  status: Status;
  role: Role;
  allowedClasses: string[];
  /** Empty on users saved before the field existed. */
  createdAt: string;
  updatedAt: string;
};

export type Count = { name: string; count: number };

export type Facets = {
  dances: Count[];
  /** One entry for each move and dance, so the same name can appear under two dances. */
  moves: (Count & { dance: string })[];
  classLevels: Count[];
  events: Count[];
};

/** An Event with what its card shows, over the videos the viewer may see. */
export type EventSummary = {
  name: string;
  count: number;
  /** ISO date or date-time of its newest dated video. */
  date?: string;
  /** Of its newest video that has a valid one, for the picture. */
  youtubeVideoId?: string;
  /** The video in the picture, or the newest one when there is no picture. */
  videoId: string;
  dances: string[];
};

/** `total` counts every match, `data` holds one page of them. */
export type Page<T> = { data: T[]; total: number };

// Requests

export const VIDEO_SORTS = [
  "date_desc",
  "date_asc",
  "videoLength_desc",
  "videoLength_asc",
  "numberOfMoves_desc",
  "numberOfMoves_asc",
] as const;
export type VideoSort = (typeof VIDEO_SORTS)[number];

/** Query of `GET /api/videos`. Left out means no filter. */
export type VideoQuery = {
  generalSearch?: string;
  danceType?: string;
  move?: string;
  /** `class:<class level>` or `event:<event>`. */
  context?: string;
  /** Videos with a class level or without an event. The filter options still count every video. */
  scope?: "classes";
  sortBy?: VideoSort;
  page?: number;
  perPage?: number;
};

/** Body of both the create and the update: an update replaces every field, moves included. */
export type VideoInput = {
  youtubeVideoId: string;
  danceName: string;
  /** `YYYY-MM-DD`. */
  date: string;
  videoLength: number;
  classLevel?: string;
  event?: string;
  description?: string;
  moves: { name: string; timestamp: number }[];
  /** On an update, that of the version the edit started from. The server refuses the edit when it is no longer that. */
  updatedAt?: string;
};

/** Body of `POST /api/videos/view`. */
export type ViewInput = { videoId: string };

/** Of `GET /api/stats`: 30 days one by one, or months. None is shorter, see docs/adr/0009. */
export const STATS_PERIODS = ["30d", "12m", "all"] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

export type AccessInput = { allowedClasses: string[] };

/** `dance` limits a move to the videos of one dance and is ignored for a dance. */
export type RenameTag = { tagType: TagType; oldName: string; newName: string; dance?: string };
export type MergeTag = { tagType: TagType; sourceName: string; targetName: string; dance?: string };
export type RenameCategory = { categoryType: CategoryType; oldName: string; newName: string };
export type MergeCategory = { categoryType: CategoryType; sourceName: string; targetName: string };

// Answers

export type AppConfig = {
  version: string;
  firebase: { apiKey: string; authDomain: string; projectId: string; appId: string };
  /** Empty when the installation has none. */
  contactEmail: string;
  /** Address of the Firebase Auth emulator for the browser. Empty outside emulator runs. */
  authEmulator: string;
};

/** `new_pending` is a user this sign-in just created. */
export type LoginResponse = { user: User; status: Status | "new_pending" };
export type MeResponse = { user: User };
export type VideosResponse = { paginatedVideos: Page<Video>; filterOptions: Facets };
export type EventsResponse = { events: EventSummary[] };
export type NewVideoResponse = { newVideo: Video };
export type UpdatedVideoResponse = { updatedVideo: Video };
export type UpdatedUserResponse = { updatedUser: User };
export type AffectedResponse = { affectedCount: number };
export type DeletedResponse = { deletedCount: number };
export type SuccessResponse = { success: true };

export type StatsBucket = {
  /** `YYYY-MM-DD` for a day, `YYYY-MM` for a month. */
  start: string;
  views: number;
  visits: number;
};
export type StatsPerson = {
  id: string;
  name: string;
  views: number;
  visits: number;
  /** `YYYY-MM-DD`. */
  lastVisit: string;
};
/** Admins are in none of it. A view and a visit are those of CONTEXT.md. */
export type StatsResponse = {
  /** The first day with anything counted, `YYYY-MM-DD`. Missing before that. */
  since?: string;
  totals: { views: number; visits: number; activePeople: number };
  /** Oldest first, also those with nothing. */
  buckets: StatsBucket[];
  /** The most viewed that still exist, by the event they have now. */
  videos: (Count & { id: string })[];
  events: Count[];
  /** Since the beginning, whatever the period: nothing is stored of a person by day. */
  people: StatsPerson[];
};

export const ERROR_CODES = [
  "signed_out",
  "not_approved",
  "not_admin",
  "not_found",
  "invalid",
  "would_publish",
  "email_not_verified",
  "self_change",
  "last_admin",
  "changed",
  "rate_limited",
  "unavailable",
  "failed",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type ErrorResponse = {
  /** English, for logs. The website shows its own text for the code. */
  message: string;
  code?: ErrorCode;
  /** Only with `would_publish`: how many videos would become public. */
  becomesPublic?: number;
};

// Audit events

export type VideoChange = {
  field:
    | "youtubeVideoId"
    | "danceName"
    | "date"
    | "videoLength"
    | "classLevel"
    | "event"
    | "description"
    | "moveAdded"
    | "moveRemoved"
    | "moveRenamed"
    | "moveRetimed";
  from: string;
  to: string;
};

type Affected<Unit> = { affectedCount: number; affectedUnit: Unit };
type TagChange = Affected<"videos" | "moves"> & { tagType: TagType; dance?: string };
type CategoryChange = Affected<"videos"> & { categoryType: CategoryType };

/** What the server stores with each kind of audit event. */
export type AuditOperands = {
  uploadedVideo: { danceName: string };
  updatedVideo: { danceName: string; changes: VideoChange[] };
  deletedVideo: { danceName: string };
  addedTag: { tagType: TagType; name: string };
  renamedTag: TagChange & { oldName: string; newName: string };
  mergedTag: TagChange & { sourceName: string; targetName: string };
  deletedTag: TagChange & { tagName: string };
  addedCategory: { categoryType: CategoryType; name: string };
  renamedCategory: CategoryChange & { oldName: string; newName: string };
  mergedCategory: CategoryChange & { sourceName: string; targetName: string };
  deletedCategory: CategoryChange & { tagName: string };
  newUser: { userName: string; email: string };
  approvedUser: { userName: string; email: string; fromStatus: Status };
  rejectedUser: { userName: string; email: string };
  promotedUser: { userName: string };
  demotedUser: { userName: string };
  updatedUserAccess: { userName: string } & AccessInput;
  deletedRejectedUsers: { count: number };
  loggedOut: { userName: string };
};
export type AuditKind = keyof AuditOperands;

/** Every kind once; the type check fails when one is missing. */
export const AUDIT_KINDS = Object.keys({
  uploadedVideo: 0,
  updatedVideo: 0,
  deletedVideo: 0,
  addedTag: 0,
  renamedTag: 0,
  mergedTag: 0,
  deletedTag: 0,
  addedCategory: 0,
  renamedCategory: 0,
  mergedCategory: 0,
  deletedCategory: 0,
  newUser: 0,
  approvedUser: 0,
  rejectedUser: 0,
  promotedUser: 0,
  demotedUser: 0,
  updatedUserAccess: 0,
  deletedRejectedUsers: 0,
  loggedOut: 0,
} satisfies Record<AuditKind, 0>) as AuditKind[];

/** Stored events may come from any version, so the reader takes nothing about them for granted. */
export type AuditEvent = {
  id: string;
  timestamp: string;
  userName: string;
  /** Missing on events saved before 0.9.0. */
  userId?: string;
  kind?: string;
  operands?: Record<string, unknown>;
  /** English prose, only on events saved before they had a kind. */
  action?: string;
};
