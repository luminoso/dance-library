export interface DanceMove {
  id: string;
  name: string;
  timestamp: number; // in seconds
}

export interface DanceVideo {
  id: string;
  youtubeVideoId: string;
  danceName: string;
  date: string; // ISO string format of class/event
  dateAdded: string; // ISO string format of when video was added
  videoLength: number; // in seconds
  numberOfMoves: number;
  moves: DanceMove[];
  classLevel?: string;
  event?: string;
  description?: string;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  firebaseUid: string;
  name: string;
  email: string;
  status: 'pending' | 'approved' | 'rejected';
  role: 'admin' | 'user';
  allowedClasses?: string[];
  hasEventAccess?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userName: string;
  kind?: string;
  operands?: Record<string, unknown>;
  // Rows written before audit events became data carry English prose here instead.
  action?: string;
}

export interface Filters {
  generalSearch: string;
  danceType: string;
  move: string;
  context: string;
  sortBy: string;
}

export interface FilterOptions {
  dances: { name: string; count: number }[];
  moves: { name: string; dance: string; count: number }[];
  classLevels: { name: string; count: number }[];
  events: { name: string; count: number }[];
}

export interface Taxonomy {
  danceTypes: { name: string; count: number }[];
  moves: { name: string; dance: string; count: number }[];
  classLevels: { name: string; count: number }[];
  events: { name: string; count: number }[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
}

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export type AdminView = 'upload' | 'manage-dances' | 'manage-moves' | 'manage-categories' | 'manage-users' | 'audit-log';
