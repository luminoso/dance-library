import type { BackendService, WriteResult } from './backend';
import type { DanceVideo, AuditLogEntry, User, Filters, PaginatedResponse, FilterOptions } from '../types';
import { DEFAULT_API_BASE_URL } from './constants';

const API_BASE = import.meta.env.VITE_API_URL || DEFAULT_API_BASE_URL;

export class SQLiteBackendService implements BackendService {

    /**
     * Helper method to make authenticated requests with session cookies
     */
    private async request<T>(
        endpoint: string,
        options?: RequestInit
    ): Promise<T> {
        const url = `${API_BASE}${endpoint}`;
        const isDev = import.meta.env?.DEV ?? false;

        if (isDev) {
            console.log(`[SQLiteBackend] Fetching: ${options?.method || 'GET'} ${url}`);
        }

        try {
            const response = await fetch(url, {
                ...options,
                credentials: 'include', // Include cookies in all requests
                headers: {
                    'Content-Type': 'application/json',
                    ...options?.headers,
                },
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ message: 'Request failed' }));
                const errorMessage = errorData.message || `Request failed with status ${response.status}`;

                if (isDev) {
                    console.error(`[SQLiteBackend] Request failed:`, {
                        url,
                        method: options?.method || 'GET',
                        status: response.status,
                        statusText: response.statusText,
                        error: errorData
                    });
                }

                throw new Error(errorMessage);
            }

            const data = await response.json();

            if (isDev) {
                console.log(`[SQLiteBackend] Success: ${options?.method || 'GET'} ${url}`, data);
            }

            return data;
        } catch (error) {
            if (isDev) {
                console.error(`[SQLiteBackend] Network error:`, {
                    url,
                    method: options?.method || 'GET',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    stack: error instanceof Error ? error.stack : undefined
                });
            }
            throw error;
        }
    }

    async getVideo(id: string): Promise<DanceVideo | null> {
        try {
            return await this.request<DanceVideo>(`/videos/${id}`);
        } catch (error) {
            console.error(`Failed to get video ${id}:`, error);
            return null;
        }
    }

    async getFilteredData(
        filters: Filters,
        page: number,
        perPage: number
    ): Promise<{ paginatedVideos: PaginatedResponse<DanceVideo>, filterOptions: FilterOptions }> {
        const params = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString(),
        });

        if (filters.generalSearch) params.append('generalSearch', filters.generalSearch);
        if (filters.danceType) params.append('danceType', filters.danceType);
        if (filters.move) params.append('move', filters.move);
        if (filters.dateRange) params.append('dateRange', filters.dateRange);
        if (filters.customDate) params.append('customDate', filters.customDate);
        if (filters.context) params.append('context', filters.context);
        if (filters.sortBy) params.append('sortBy', filters.sortBy);

        return this.request(`/videos?${params}`);
    }

    async getUsers(
        filters: { status: 'all' | 'pending' | 'approved' | 'rejected' },
        page: number,
        perPage: number
    ): Promise<PaginatedResponse<User>> {
        const params = new URLSearchParams({
            status: filters.status,
            page: page.toString(),
            perPage: perPage.toString()
        });
        return this.request(`/users?${params}`);
    }

    async getAuditLog(page: number, perPage: number): Promise<PaginatedResponse<AuditLogEntry>> {
        const params = new URLSearchParams({
            page: page.toString(),
            perPage: perPage.toString()
        });
        return this.request(`/audit?${params}`);
    }

    async login(credentials: { name: string; email: string }): Promise<{
        user: User | null;
        status: 'approved' | 'pending' | 'rejected' | 'new_pending';
        newAuditLogEntry?: AuditLogEntry;
    }> {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                name: credentials.name,
                email: credentials.email
            })
        });
    }

    async logout(user: User): Promise<{ newAuditLogEntry: AuditLogEntry | null }> {
        return this.request('/auth/logout', {
            method: 'POST'
        });
    }

    async checkSession(): Promise<{ user: User | null }> {
        try {
            return await this.request<{ user: User }>('/auth/me');
        } catch (error) {
            // No active session or session expired
            return { user: null };
        }
    }

    async addVideo(
        videoData: Omit<DanceVideo, 'id' | 'dateAdded' | 'numberOfMoves'>,
        user: User
    ): Promise<WriteResult<{ newVideo: DanceVideo }>> {
        return this.request('/videos', {
            method: 'POST',
            body: JSON.stringify(videoData)
        });
    }

    async updateVideo(
        updatedVideo: DanceVideo,
        user: User
    ): Promise<WriteResult<{ updatedVideo: DanceVideo }>> {
        return this.request(`/videos/${updatedVideo.id}`, {
            method: 'PUT',
            body: JSON.stringify(updatedVideo)
        });
    }

    async deleteVideo(videoId: string, user: User): Promise<WriteResult> {
        return this.request(`/videos/${videoId}`, {
            method: 'DELETE'
        });
    }

    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string, user: User): Promise<WriteResult> {
        return this.request('/manage/tags/rename', {
            method: 'PUT',
            body: JSON.stringify({ tagType, oldName, newName })
        });
    }

    async mergeTags(tagType: 'dance' | 'move', sourceName: string, targetName: string, user: User): Promise<WriteResult> {
        return this.request('/manage/tags/merge', {
            method: 'POST',
            body: JSON.stringify({ tagType, sourceName, targetName })
        });
    }

    async deleteTag(tagType: 'dance' | 'move', name: string, user: User): Promise<WriteResult> {
        return this.request(`/manage/tags/${tagType}/${encodeURIComponent(name)}`, {
            method: 'DELETE'
        });
    }

    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string, user: User): Promise<WriteResult> {
        return this.request('/manage/categories/rename', {
            method: 'PUT',
            body: JSON.stringify({ categoryType, oldName, newName })
        });
    }

    async mergeCategory(categoryType: 'class' | 'event', sourceName: string, targetName: string, user: User): Promise<WriteResult> {
        return this.request('/manage/categories/merge', {
            method: 'POST',
            body: JSON.stringify({ categoryType, sourceName, targetName })
        });
    }

    async deleteCategory(categoryType: 'class' | 'event', name: string, user: User): Promise<WriteResult> {
        return this.request(`/manage/categories/${categoryType}/${encodeURIComponent(name)}`, {
            method: 'DELETE'
        });
    }

    async approveUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return this.request(`/users/${userId}/approve`, {
            method: 'PUT'
        });
    }

    async rejectUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return this.request(`/users/${userId}/reject`, {
            method: 'PUT'
        });
    }

    async promoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return this.request(`/users/${userId}/promote`, {
            method: 'PUT'
        });
    }

    async demoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
        return this.request(`/users/${userId}/demote`, {
            method: 'PUT'
        });
    }

    async deleteAllRejectedUsers(adminUser: User): Promise<{ deletedCount: number; newAuditLogEntry: AuditLogEntry | null }> {
        return this.request('/users/rejected', {
            method: 'DELETE'
        });
    }

    async getTaxonomyData(): Promise<{
        danceTypes: { name: string; count: number }[];
        moves: { name: string; dance: string; count: number }[];
        classLevels: { name: string; count: number }[];
        events: { name: string; count: number }[];
    }> {
        return this.request('/videos/taxonomy');
    }
}
