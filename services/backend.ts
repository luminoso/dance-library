import type { DanceVideo, AuditLogEntry, User, Filters, PaginatedResponse, FilterOptions } from '../types';

/**
 * Represents the standard result of a write operation in the backend.
 * It includes the audit log entry for the action and can optionally include
 * the created or updated data entity.
 * @template T - An object containing the primary data returned by the operation (e.g., { newVideo: DanceVideo }).
 */
export type WriteResult<T = {}> = T & {
  newAuditLogEntry: AuditLogEntry;
};

/**
 * Defines the contract for all backend data operations.
 * This interface allows for interchangeable backend implementations (e.g., mock, SQLite, remote API).
 */
export interface BackendService {
  /**
   * Retrieves a single dance video by its ID.
   * @param id - The ID of the video.
   * @returns A promise that resolves to the dance video or null if not found.
   */
  getVideo(id: string): Promise<DanceVideo | null>;

  /**
   * Retrieves a paginated and filtered list of dance videos along with calculated filter options.
   * @param filters - The filtering criteria for the videos.
   * @param page - The page number to retrieve.
   * @param perPage - The number of videos per page.
   * @returns A promise that resolves to an object containing the paginated videos and the available filter options with counts.
   */
  getFilteredData(filters: Filters, page: number, perPage: number): Promise<{ paginatedVideos: PaginatedResponse<DanceVideo>, filterOptions: FilterOptions }>;

  /**
   * Retrieves a paginated list of all users, with an option to filter by status.
   * @param filters - The status filter for users.
   * @param page - The page number to retrieve.
   * @param perPage - The number of users per page.
   * @returns A promise that resolves to a paginated response containing the users.
   */
  getUsers(filters: { status: 'all' | 'pending' | 'approved' | 'rejected' }, page: number, perPage: number): Promise<PaginatedResponse<User>>;

  /**
   * Retrieves a paginated list of audit log entries, sorted by most recent first.
   * @param page - The page number to retrieve.
   * @param perPage - The number of log entries per page.
   * @returns A promise that resolves to a paginated response containing audit log entries.
   */
  getAuditLog(page: number, perPage: number): Promise<PaginatedResponse<AuditLogEntry>>;

  /**
   * Handles user login. Checks for existing users or creates a new user with 'pending' status.
   * @param credentials - The user's name and email, typically from a social login provider.
   * @returns A promise that resolves to an object detailing the outcome:
   * - `user`: The user object if login is successful (status is 'approved').
   * - `status`: The user's status, which determines the frontend's response.
   * - `newAuditLogEntry`: An optional audit log entry if a new user is created or an approved user logs in.
   */
  login(credentials: { name: string; email: string }): Promise<{ user: User | null; status: 'approved' | 'pending' | 'rejected' | 'new_pending'; newAuditLogEntry?: AuditLogEntry }>;

  /**
   * Handles user logout. This is primarily for audit logging purposes.
   * @param user - The user object who is logging out.
   * @returns A promise that resolves with a new audit log entry for the logout action.
   */
  logout(user: User): Promise<{ newAuditLogEntry: AuditLogEntry | null }>;

  /**
   * Checks if there's an active session and returns the current user.
   * @returns A promise that resolves to an object containing the user if session exists, null otherwise.
   */
  checkSession(): Promise<{ user: User | null }>;

  /**
   * Adds a new video to the library.
   * @param videoData - The data for the new video, excluding backend-generated fields like id, dateAdded, numberOfMoves, uploadedBy, createdAt, and updatedAt.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with the newly created video and an audit log entry.
   */
  addVideo(videoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>, user: User): Promise<WriteResult<{ newVideo: DanceVideo }>>;

  /**
   * Updates an existing video in the library.
   * @param updatedVideo - The video object with updated data.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with the updated video and an audit log entry.
   */
  updateVideo(updatedVideo: DanceVideo, user: User): Promise<WriteResult<{ updatedVideo: DanceVideo }>>;

  /**
   * Deletes a video from the library.
   * @param videoId - The ID of the video to delete.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry for the deletion.
   */
  deleteVideo(videoId: string, user: User): Promise<WriteResult>;

  /**
   * Renames a tag (either a dance name or a move name) across all relevant videos.
   * @param tagType - The type of tag to rename ('dance' or 'move').
   * @param oldName - The current name of the tag.
   * @param newName - The new name for the tag.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  renameTag(tagType: 'dance' | 'move', oldName: string, newName: string, user: User): Promise<WriteResult>;

  /**
   * Merges one tag into another, effectively renaming all instances of the source tag to the target tag.
   * @param tagType - The type of tag to merge ('dance' or 'move').
   * @param sourceName - The name of the tag to merge from (this tag will be eliminated).
   * @param targetName - The name of the tag to merge into.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  mergeTags(tagType: 'dance' | 'move', sourceName: string, targetName: string, user: User): Promise<WriteResult>;

  /**
   * Deletes a tag from the system.
   * For 'dance' tags, this will delete all associated videos.
   * For 'move' tags, this will remove the move from all videos it appears in.
   * @param tagType - The type of tag to delete ('dance' or 'move').
   * @param name - The name of the tag to delete.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  deleteTag(tagType: 'dance' | 'move', name: string, user: User): Promise<WriteResult>;

  /**
   * Renames a category (class level or event) across all relevant videos.
   * @param categoryType - The type of category ('class' or 'event').
   * @param oldName - The current name of the category.
   * @param newName - The new name for the category.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string, user: User): Promise<WriteResult>;

  /**
   * Merges one category into another.
   * @param categoryType - The type of category ('class' or 'event').
   * @param sourceName - The name of the category to merge from.
   * @param targetName - The name of the category to merge into.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  mergeCategory(categoryType: 'class' | 'event', sourceName: string, targetName: string, user: User): Promise<WriteResult>;

  /**
   * Deletes a category. This removes the category property from all associated videos, but does not delete the videos.
   * @param categoryType - The type of category ('class' or 'event').
   * @param name - The name of the category to delete.
   * @param user - The user performing the action, for auditing.
   * @returns A promise that resolves with an audit log entry.
   */
  deleteCategory(categoryType: 'class' | 'event', name: string, user: User): Promise<WriteResult>;

  /**
   * Approves a user's account, changing their status to 'approved'.
   * @param userId - The ID of the user to approve.
   * @param adminUser - The admin user performing the action, for auditing.
   * @returns A promise that resolves with the updated user object and an audit log entry.
   */
  approveUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>>;

  /**
   * Rejects a user's account or revokes access, changing their status to 'rejected'.
   * @param userId - The ID of the user to reject/revoke.
   * @param adminUser - The admin user performing the action, for auditing.
   * @returns A promise that resolves with the updated user object and an audit log entry.
   */
  rejectUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>>;

  /**
   * Promotes a user to the 'admin' role.
   * @param userId - The ID of the user to promote.
   * @param adminUser - The admin user performing the action, for auditing.
   * @returns A promise that resolves with the updated user object and an audit log entry.
   */
  promoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>>;

  /**
   * Demotes an admin back to the 'user' role.
   * @param userId - The ID of the user to demote.
   * @param adminUser - The admin user performing the action, for auditing.
   * @returns A promise that resolves with the updated user object and an audit log entry.
   */
  demoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>>;

  /**
   * Deletes all rejected users from the system.
   * @param adminUser - The admin user performing the action, for auditing.
   * @returns A promise that resolves with the count of deleted users and an audit log entry (null if no users deleted).
   */
  deleteAllRejectedUsers(adminUser: User): Promise<{ deletedCount: number; newAuditLogEntry: AuditLogEntry | null }>;

  /**
   * Updates a user's access rights (allowed classes and event access).
   * @param userId - The ID of the user to update.
   * @param allowedClasses - The list of classes the user is allowed to access.
   * @param hasEventAccess - Whether the user has access to event videos.
   * @param adminUser - The admin user performing the action.
   * @returns A promise that resolves with the updated user object and an audit log entry.
   */
  updateUserAccess(userId: string, allowedClasses: string[], hasEventAccess: boolean, adminUser: User): Promise<WriteResult<{ updatedUser: User }>>;

  /**
   * Retrieves all unique taxonomy data (dance types, moves, class levels, events) along with their usage counts.
   * This is used to populate dropdowns in the UI for filtering and data entry.
   * @returns A promise that resolves to an object containing arrays of unique taxonomy items with counts.
   */
  getTaxonomyData(): Promise<{
    danceTypes: { name: string; count: number }[];
    moves: { name: string; dance: string; count: number }[];
    classLevels: { name: string; count: number }[];
    events: { name: string; count: number }[];
  }>;
}
