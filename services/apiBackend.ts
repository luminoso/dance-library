import { DanceVideo, AuditLogEntry, User, Filters, PaginatedResponse, FilterOptions } from '../types';
import { loginBackendService } from './login_backend';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// ponytail: the user list and the audit log each load as one page and are filtered in the browser;
// page or filter on the server when either outgrows its limit.
const ADMIN_LIST_LIMIT = 200;
const AUDIT_LOG_LIMIT = 1000;

export class ApiError extends Error {
    constructor(message: string, readonly status: number, readonly body: { becomesPublic?: number }) {
        super(message);
        this.name = 'ApiError';
    }
}

class APIBackendService {

    private async _fetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };

        const user = loginBackendService.getCurrentUser();
        if (user && user.getIdToken) {
            headers['Authorization'] = `Bearer ${await user.getIdToken()}`;
        }

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                ...headers,
                ...options.headers,
            },
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new ApiError(errorData.message || `API Error: ${response.statusText}`, response.status, errorData);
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

    async getUsers(): Promise<PaginatedResponse<User>> {
        return await this._fetch<PaginatedResponse<User>>(`/users?status=all&page=1&perPage=${ADMIN_LIST_LIMIT}`);
    }

    async getAuditLog(): Promise<PaginatedResponse<AuditLogEntry>> {
        return await this._fetch<PaginatedResponse<AuditLogEntry>>(`/audit?page=1&perPage=${AUDIT_LOG_LIMIT}`);
    }

    async login(credentials: { name: string; email: string }): Promise<{ user: User | null; status: 'approved' | 'pending' | 'rejected' | 'new_pending' }> {
        return await this._fetch<{ user: User | null; status: 'approved' | 'pending' | 'rejected' | 'new_pending' }>('/auth/login', {
            method: 'POST',
            body: JSON.stringify(credentials)
        });
    }

    async logout(): Promise<void> {
        await this._fetch<unknown>('/auth/logout', {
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

    /** Resolves to the new video's id. */
    async addVideo(videoData: Omit<DanceVideo, 'id' | 'numberOfMoves' | 'uploadedBy' | 'createdAt' | 'updatedAt'>): Promise<string> {
        const { newVideo } = await this._fetch<{ newVideo: DanceVideo }>('/videos', {
            method: 'POST',
            body: JSON.stringify(videoData)
        });
        return newVideo.id;
    }

    async updateVideo(updatedVideo: DanceVideo): Promise<void> {
        await this._fetch<unknown>(`/videos/${updatedVideo.id}`, {
            method: 'PUT',
            body: JSON.stringify(updatedVideo)
        });
    }

    async deleteVideo(videoId: string): Promise<void> {
        await this._fetch<unknown>(`/videos/${videoId}`, {
            method: 'DELETE'
        });
    }

    /** A move changes in every dance unless one is given; the same goes for merging and deleting it. */
    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string, dance?: string): Promise<void> {
        await this._fetch<unknown>('/manage/tags/rename', {
            method: 'PUT',
            body: JSON.stringify({ tagType, oldName, newName, dance })
        });
    }

    async mergeTags(tagType: 'dance' | 'move', sourceName: string, targetName: string, dance?: string): Promise<void> {
        await this._fetch<unknown>('/manage/tags/merge', {
            method: 'POST',
            body: JSON.stringify({ tagType, sourceName, targetName, dance })
        });
    }

    async deleteTag(tagType: 'dance' | 'move', name: string, dance?: string): Promise<void> {
        const scope = dance === undefined ? '' : `?dance=${encodeURIComponent(dance)}`;
        await this._fetch<unknown>(`/manage/tags/${tagType}/${encodeURIComponent(name)}${scope}`, {
            method: 'DELETE'
        });
    }

    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string): Promise<void> {
        await this._fetch<unknown>('/manage/categories/rename', {
            method: 'PUT',
            body: JSON.stringify({ categoryType, oldName, newName })
        });
    }

    async mergeCategory(categoryType: 'class' | 'event', sourceName: string, targetName: string): Promise<void> {
        await this._fetch<unknown>('/manage/categories/merge', {
            method: 'POST',
            body: JSON.stringify({ categoryType, sourceName, targetName })
        });
    }

    /** Resolves to 0 when deleted, or to the number of videos it would make public when that still needs makePublic. */
    async deleteCategory(categoryType: 'class' | 'event', name: string, makePublic: boolean): Promise<number> {
        try {
            await this._fetch<unknown>(`/manage/categories/${categoryType}/${encodeURIComponent(name)}${makePublic ? '?makePublic=true' : ''}`, {
                method: 'DELETE'
            });
            return 0;
        } catch (error) {
            if (error instanceof ApiError && error.status === 409 && error.body.becomesPublic) return error.body.becomesPublic;
            throw error;
        }
    }

    async approveUser(userId: string): Promise<void> {
        await this._fetch<unknown>(`/users/${userId}/approve`, {
            method: 'PUT'
        });
    }

    async rejectUser(userId: string): Promise<void> {
        await this._fetch<unknown>(`/users/${userId}/reject`, {
            method: 'PUT'
        });
    }

    async promoteUser(userId: string): Promise<void> {
        await this._fetch<unknown>(`/users/${userId}/promote`, {
            method: 'PUT'
        });
    }

    async demoteUser(userId: string): Promise<void> {
        await this._fetch<unknown>(`/users/${userId}/demote`, {
            method: 'PUT'
        });
    }

    async deleteAllRejectedUsers(): Promise<{ deletedCount: number }> {
        return await this._fetch<{ deletedCount: number }>('/users/rejected', {
            method: 'DELETE'
        });
    }

    async updateUserAccess(userId: string, allowedClasses: string[], hasEventAccess: boolean): Promise<void> {
        await this._fetch<unknown>(`/users/${userId}/access`, {
            method: 'PUT',
            body: JSON.stringify({ allowedClasses, hasEventAccess })
        });
    }

    async getTaxonomyData(): Promise<FilterOptions> {
        return await this._fetch<FilterOptions>('/videos/taxonomy');
    }
}

export const apiBackendService = new APIBackendService();
