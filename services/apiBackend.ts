import { DanceVideo, AuditLogEntry, User, Filters, PaginatedResponse, FilterOptions } from '../types';
import { loginBackendService } from './login_backend';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export type WriteResult<T = {}> = T & {
  newAuditLogEntry: AuditLogEntry;
};

export class ApiError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
        this.name = 'ApiError';
    }
}

class APIBackendService {

    private async _getHeaders(): Promise<HeadersInit> {
        const headers: HeadersInit = {
            'Content-Type': 'application/json',
        };

        const user = loginBackendService.getCurrentUser();
        if (user && user.getIdToken) {
            const token = await user.getIdToken();
            headers['Authorization'] = `Bearer ${token}`;
        }

        return headers;
    }

    private async _fetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
        const headers = await this._getHeaders();
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                ...headers,
                ...options.headers,
            },
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new ApiError(errorData.message || `API Error: ${response.statusText}`, response.status);
        }

        return response.json();
    }

    async getVideo(id: string): Promise<DanceVideo | null> {
        try {
            return await this._fetch<DanceVideo>(`/videos/${id}`);
        } catch (error) {
            console.error(`Failed to fetch video ${id}:`, error);
            return null;
        }
    }

    async getFilteredData(filters: Filters, page: number, perPage: number): Promise<{ paginatedVideos: PaginatedResponse<DanceVideo>, filterOptions: FilterOptions }> {
        const queryParams = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString(),
            ...Object.entries(filters).reduce((acc, [key, value]) => {
                if (value) acc[key] = String(value);
                return acc;
            }, {} as Record<string, string>)
        });

        return await this._fetch<{ paginatedVideos: PaginatedResponse<DanceVideo>, filterOptions: FilterOptions }>(`/videos?${queryParams.toString()}`);
    }

    async getUsers(filters: { status: 'all' | 'pending' | 'approved' | 'rejected' }, page: number, perPage: number): Promise<PaginatedResponse<User>> {
        const queryParams = new URLSearchParams({
            status: filters.status,
            page: page.toString(),
            perPage: perPage.toString()
        });
        return await this._fetch<PaginatedResponse<User>>(`/users?${queryParams.toString()}`);
    }

    async getAuditLog(page: number, perPage: number): Promise<PaginatedResponse<AuditLogEntry>> {
        const queryParams = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString()
        });
        return await this._fetch<PaginatedResponse<AuditLogEntry>>(`/audit?${queryParams.toString()}`);
    }

    async login(credentials: { name: string; email: string }): Promise<{ user: User | null; status: 'approved' | 'pending' | 'rejected' | 'new_pending'; newAuditLogEntry?: AuditLogEntry }> {
        return await this._fetch<{ user: User | null; status: 'approved' | 'pending' | 'rejected' | 'new_pending'; newAuditLogEntry?: AuditLogEntry }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials)
        });
    }

    async logout(user: User): Promise<{ newAuditLogEntry: AuditLogEntry | null }> {
        return await this._fetch<{ newAuditLogEntry: AuditLogEntry | null }>('/auth/logout', {
            method: 'POST'
        });
    }

    async checkSession(): Promise<{ user: User | null }> {
        try {
            // If we have a firebase user, try to get the backend user
            const firebaseUser = loginBackendService.getCurrentUser();
            if (!firebaseUser) return { user: null };

            const response = await this._fetch<{ user: User }>('/auth/me');
            return { user: response.user };
        } catch (error) {
            return { user: null };
        }
    }

    async addVideo(videoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>, user: User): Promise<WriteResult<{ newVideo: DanceVideo }>> {
        return await this._fetch<WriteResult<{ newVideo: DanceVideo }>>('/videos', {
            method: 'POST',
            body: JSON.stringify(videoData)
        });
    }

    async updateVideo(updatedVideo: DanceVideo, user: User): Promise<WriteResult<{ updatedVideo: DanceVideo }>> {
        return await this._fetch<WriteResult<{ updatedVideo: DanceVideo }>>(`/videos/${updatedVideo.id}`, {
            method: 'PUT',
            body: JSON.stringify(updatedVideo)
        });
    }

    async deleteVideo(videoId: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>(`/videos/${videoId}`, {
            method: 'DELETE'
        });
    }

    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>('/manage/tags/rename', {
            method: 'PUT',
            body: JSON.stringify({ tagType, oldName, newName })
        });
    }

    async mergeTags(tagType: 'dance' | 'move', sourceName: string, targetName: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>('/manage/tags/merge', {
            method: 'POST',
            body: JSON.stringify({ tagType, sourceName, targetName })
        });
    }

    async deleteTag(tagType: 'dance' | 'move', name: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>(`/manage/tags/${tagType}/${encodeURIComponent(name)}`, {
            method: 'DELETE'
        });
    }

    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>('/manage/categories/rename', {
            method: 'PUT',
            body: JSON.stringify({ categoryType, oldName, newName })
        });
    }

    async mergeCategory(categoryType: 'class' | 'event', sourceName: string, targetName: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>('/manage/categories/merge', {
            method: 'POST',
            body: JSON.stringify({ categoryType, sourceName, targetName })
        });
    }

    async deleteCategory(categoryType: 'class' | 'event', name: string, user: User): Promise<WriteResult> {
        return await this._fetch<WriteResult>(`/manage/categories/${categoryType}/${encodeURIComponent(name)}`, {
            method: 'DELETE'
        });
    }

    async approveUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return await this._fetch<WriteResult<{ updatedUser: User }>>(`/users/${userId}/approve`, {
            method: 'PUT'
        });
    }

    async rejectUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return await this._fetch<WriteResult<{ updatedUser: User }>>(`/users/${userId}/reject`, {
            method: 'PUT'
        });
    }

    async promoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return await this._fetch<WriteResult<{ updatedUser: User }>>(`/users/${userId}/promote`, {
            method: 'PUT'
        });
    }

    async demoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return await this._fetch<WriteResult<{ updatedUser: User }>>(`/users/${userId}/demote`, {
            method: 'PUT'
        });
    }

    async deleteAllRejectedUsers(adminUser: User): Promise<{ deletedCount: number; newAuditLogEntry: AuditLogEntry | null }> {
        return await this._fetch<{ deletedCount: number; newAuditLogEntry: AuditLogEntry | null }>('/users/rejected', {
            method: 'DELETE'
        });
    }

    async updateUserAccess(userId: string, allowedClasses: string[], hasEventAccess: boolean, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return await this._fetch<WriteResult<{ updatedUser: User }>>(`/users/${userId}/access`, {
            method: 'PUT',
            body: JSON.stringify({ allowedClasses, hasEventAccess })
        });
    }

    async getTaxonomyData(): Promise<{
        danceTypes: { name: string; count: number }[];
        moves: { name: string; dance: string; count: number }[];
        classLevels: { name: string; count: number }[];
        events: { name: string; count: number }[];
    }> {
        return await this._fetch<{
            danceTypes: { name: string; count: number }[];
            moves: { name: string; dance: string; count: number }[];
            classLevels: { name: string; count: number }[];
            events: { name: string; count: number }[];
        }>('/videos/taxonomy');
    }
}

export const apiBackendService = new APIBackendService();
