import { db, collections, generateId, serverTimestamp, getBatch } from '../db/firestore';

// Type definitions
export interface DanceMove {
    id: string;
    name: string;
    timestamp: number;
}

export interface DanceVideo {
    id: string;
    youtube_video_id: string;
    dance_name: string;
    date: string;
    date_added: string;
    video_length: number;
    number_of_moves: number;
    class_level: string;
    event: string;
    description: string;
    uploaded_by: string;
    created_at: string;
    updated_at: string;
    moves?: DanceMove[];
}

export interface FilterOptions {
    danceTypes: { name: string; count: number }[];
    moves: { name: string; dance: string; count: number }[];
    classLevels: { name: string; count: number }[];
    events: { name: string; count: number }[];
}

export class VideoService {
    private collection = db.collection(collections.videos);

    /**
     * Get video by ID with moves
     */
    async getById(videoId: string): Promise<DanceVideo | null> {
        const videoDoc = await this.collection.doc(videoId).get();

        if (!videoDoc.exists) return null;

        const video = { id: videoDoc.id, ...videoDoc.data() } as DanceVideo;

        // Get moves subcollection
        const movesSnapshot = await videoDoc.ref.collection('moves').get();
        video.moves = movesSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        } as DanceMove));

        return video;
    }

    /**
     * Create a new video with moves
     */
    async create(videoData: Omit<DanceVideo, 'id' | 'date_added' | 'number_of_moves' | 'created_at' | 'updated_at'>, moves: Omit<DanceMove, 'id'>[]): Promise<DanceVideo> {
        const id = generateId();
        const now = serverTimestamp();

        const video = {
            id,
            ...videoData,
            date_added: now,
            number_of_moves: moves.length,
            created_at: now,
            updated_at: now,
        };

        const batch = getBatch();

        // Create video document
        batch.set(this.collection.doc(id), video);

        // Create moves in subcollection
        moves.forEach(move => {
            const moveId = generateId();
            const moveRef = this.collection.doc(id).collection('moves').doc(moveId);
            batch.set(moveRef, {
                id: moveId,
                name: move.name,
                timestamp: move.timestamp,
            });
        });

        await batch.commit();

        return { ...video, date_added: new Date().toISOString(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), moves: moves.map((m, i) => ({ id: `move-${i}`, ...m })) };
    }

    /**
     * Update video and optionally its moves
     */
    async update(videoId: string, updates: Partial<DanceVideo>, newMoves?: Omit<DanceMove, 'id'>[]): Promise<DanceVideo> {
        const batch = getBatch();
        const videoRef = this.collection.doc(videoId);

        // Update video document
        const videoUpdates: any = {
            ...updates,
            updated_at: serverTimestamp(),
        };

        if (newMoves) {
            videoUpdates.number_of_moves = newMoves.length;

            // Delete old moves
            const oldMovesSnapshot = await videoRef.collection('moves').get();
            oldMovesSnapshot.docs.forEach(doc => {
                batch.delete(doc.ref);
            });

            // Add new moves
            newMoves.forEach(move => {
                const moveId = generateId();
                const moveRef = videoRef.collection('moves').doc(moveId);
                batch.set(moveRef, {
                    id: moveId,
                    name: move.name,
                    timestamp: move.timestamp,
                });
            });
        }

        batch.update(videoRef, videoUpdates);
        await batch.commit();

        return this.getById(videoId) as Promise<DanceVideo>;
    }

    /**
     * Delete video and all its moves
     */
    async delete(videoId: string): Promise<void> {
        const batch = getBatch();
        const videoRef = this.collection.doc(videoId);

        // Delete all moves in subcollection
        const movesSnapshot = await videoRef.collection('moves').get();
        movesSnapshot.docs.forEach(doc => {
            batch.delete(doc.ref);
        });

        // Delete video document
        batch.delete(videoRef);

        await batch.commit();
    }

    /**
     * Get filtered and paginated videos
     */
    async getFiltered(filters: {
        generalSearch?: string;
        danceType?: string;
        move?: string;
        dateRange?: string;
        customDate?: string;
        context?: string;
        classLevel?: string;
        eventName?: string;
        sortBy?: string;
        page: number;
        perPage: number;
        userAccess?: {
            isAdmin: boolean;
            allowedClasses: string[];
            hasEventAccess: boolean;
        };
    }): Promise<{ videos: DanceVideo[]; total: number; page: number; perPage: number; totalPages: number }> {
        let query = this.collection as FirebaseFirestore.Query;

        // Apply filters
        if (filters.danceType) {
            query = query.where('dance_name', '==', filters.danceType);
        }

        if (filters.context === 'class' && filters.classLevel) {
            query = query.where('class_level', '==', filters.classLevel);
        } else if (filters.context === 'event' && filters.eventName) {
            query = query.where('event', '==', filters.eventName);
        }

        // Sort - map camelCase to snake_case for Firestore
        const sortFieldRaw = filters.sortBy?.split('_')[0] || 'date';
        const sortFieldMap: Record<string, string> = {
            'dateAdded': 'date_added',
            'videoLength': 'video_length',
            'numberOfMoves': 'number_of_moves'
        };
        const sortField = sortFieldMap[sortFieldRaw] || sortFieldRaw;
        const sortDirection = filters.sortBy?.includes('_asc') ? 'asc' : 'desc';

        console.log('[VideoService.getFiltered] 🔍 Query setup:', {
            sortFieldRaw,
            sortField,
            sortDirection,
            danceType: filters.danceType,
            context: filters.context,
            classLevel: filters.classLevel
        });

        query = query.orderBy(sortField as any, sortDirection as any);

        // Get all matching docs (we'll filter moves and general search in memory)
        console.log('[VideoService.getFiltered] Executing Firestore query...');
        const snapshot = await query.get();
        console.log('[VideoService.getFiltered] Query returned', snapshot.size, 'documents');

        let allVideos = await Promise.all(
            snapshot.docs.map(async doc => {
                const video = { id: doc.id, ...doc.data() } as DanceVideo;
                const movesSnapshot = await doc.ref.collection('moves').get();
                video.moves = movesSnapshot.docs.map(m => ({ id: m.id, ...m.data() } as DanceMove));
                return video;
            })
        );

        // Filter by user access
        if (filters.userAccess && !filters.userAccess.isAdmin) {
            const { allowedClasses, hasEventAccess } = filters.userAccess;
            allVideos = allVideos.filter(video => {
                // 1. If video has no class AND no event, it's visible (public)
                if (!video.class_level && !video.event) return true;

                // 2. If video has class, user must have access to that class
                if (video.class_level && allowedClasses.includes(video.class_level)) return true;

                // 3. If video has event, user must have event access
                if (video.event && hasEventAccess) return true;

                return false;
            });
        }

        // Filter by move (in memory)
        if (filters.move) {
            allVideos = allVideos.filter(v =>
                v.moves?.some(m => m.name === filters.move)
            );
        }

        // Filter by general search (in memory)
        if (filters.generalSearch) {
            const searchLower = filters.generalSearch.toLowerCase();
            allVideos = allVideos.filter(v =>
                v.dance_name.toLowerCase().includes(searchLower) ||
                v.description?.toLowerCase().includes(searchLower) ||
                v.moves?.some(m => m.name.toLowerCase().includes(searchLower))
            );
        }

        // Pagination
        const total = allVideos.length;
        const start = (filters.page - 1) * filters.perPage;
        const videos = allVideos.slice(start, start + filters.perPage);

        return {
            videos,
            total,
            page: filters.page,
            perPage: filters.perPage,
            totalPages: Math.ceil(total / filters.perPage),
        };
    }

    /**
     * Get taxonomy data (all unique values with counts)
     */
    async getTaxonomy(): Promise<FilterOptions> {
        const snapshot = await this.collection.get();

        const danceTypesMap = new Map<string, number>();
        const movesMap = new Map<string, { dance: string; count: number }>();
        const classLevelsMap = new Map<string, number>();
        const eventsMap = new Map<string, number>();

        for (const doc of snapshot.docs) {
            const video = doc.data() as DanceVideo;

            // Dance types
            if (video.dance_name) {
                danceTypesMap.set(video.dance_name, (danceTypesMap.get(video.dance_name) || 0) + 1);
            }

            // Class levels
            if (video.class_level) {
                classLevelsMap.set(video.class_level, (classLevelsMap.get(video.class_level) || 0) + 1);
            }

            // Events
            if (video.event) {
                eventsMap.set(video.event, (eventsMap.get(video.event) || 0) + 1);
            }

            // Moves
            const movesSnapshot = await doc.ref.collection('moves').get();
            movesSnapshot.docs.forEach(moveDoc => {
                const move = moveDoc.data() as DanceMove;
                if (move.name) {
                    const existing = movesMap.get(move.name);
                    if (existing) {
                        existing.count++;
                    } else {
                        movesMap.set(move.name, { dance: video.dance_name, count: 1 });
                    }
                }
            });
        }

        return {
            danceTypes: Array.from(danceTypesMap.entries())
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => a.name.localeCompare(b.name)),
            moves: Array.from(movesMap.entries())
                .map(([name, { dance, count }]) => ({ name, dance, count }))
                .sort((a, b) => a.name.localeCompare(b.name)),
            classLevels: Array.from(classLevelsMap.entries())
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => a.name.localeCompare(b.name)),
            events: Array.from(eventsMap.entries())
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => a.name.localeCompare(b.name)),
        };
    }

    /**
     * Rename a tag (dance name or move name) across all videos
     */
    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string): Promise<number> {
        let count = 0;

        if (tagType === 'dance') {
            const snapshot = await this.collection.where('dance_name', '==', oldName).get();
            const batch = getBatch();

            snapshot.docs.forEach(doc => {
                batch.update(doc.ref, { dance_name: newName, updated_at: serverTimestamp() });
                count++;
            });

            if (count > 0) await batch.commit();
        } else {
            // For moves, we need to iterate through all videos
            const snapshot = await this.collection.get();

            for (const doc of snapshot.docs) {
                const movesSnapshot = await doc.ref.collection('moves').where('name', '==', oldName).get();

                if (!movesSnapshot.empty) {
                    const batch = getBatch();
                    movesSnapshot.docs.forEach(moveDoc => {
                        batch.update(moveDoc.ref, { name: newName });
                        count++;
                    });
                    batch.update(doc.ref, { updated_at: serverTimestamp() });
                    await batch.commit();
                }
            }
        }

        return count;
    }

    /**
     * Delete a tag
     */
    async deleteTag(tagType: 'dance' | 'move', name: string): Promise<number> {
        let count = 0;

        if (tagType === 'dance') {
            // Delete all videos with this dance name
            const snapshot = await this.collection.where('dance_name', '==', name).get();

            for (const doc of snapshot.docs) {
                await this.delete(doc.id);
                count++;
            }
        } else {
            // Remove move from all videos
            const snapshot = await this.collection.get();

            for (const doc of snapshot.docs) {
                const movesSnapshot = await doc.ref.collection('moves').where('name', '==', name).get();

                if (!movesSnapshot.empty) {
                    const batch = getBatch();
                    movesSnapshot.docs.forEach(moveDoc => {
                        batch.delete(moveDoc.ref);
                        count++;
                    });

                    // Update video's move count
                    const remainingCount = (await doc.ref.collection('moves').get()).size - movesSnapshot.size;
                    batch.update(doc.ref, {
                        number_of_moves: remainingCount,
                        updated_at: serverTimestamp()
                    });

                    await batch.commit();
                }
            }
        }

        return count;
    }

    /**
     * Rename a category
     */
    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string): Promise<number> {
        const field = categoryType === 'class' ? 'class_level' : 'event';
        const snapshot = await this.collection.where(field, '==', oldName).get();

        if (snapshot.empty) return 0;

        const batch = getBatch();
        snapshot.docs.forEach(doc => {
            batch.update(doc.ref, { [field]: newName, updated_at: serverTimestamp() });
        });

        await batch.commit();
        return snapshot.size;
    }

    /**
     * Delete a category
     */
    async deleteCategory(categoryType: 'class' | 'event', name: string): Promise<number> {
        const field = categoryType === 'class' ? 'class_level' : 'event';
        const snapshot = await this.collection.where(field, '==', name).get();

        if (snapshot.empty) return 0;

        const batch = getBatch();
        snapshot.docs.forEach(doc => {
            batch.update(doc.ref, { [field]: '', updated_at: serverTimestamp() });
        });

        await batch.commit();
        return snapshot.size;
    }
}

// Export singleton instance
export const videoService = new VideoService();
