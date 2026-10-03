import { db, collections, generateId, serverTimestamp, getBatch } from '../db/firestore';
import { cached } from '../utils/ttlCache';

// Type definitions
export interface DanceMove {
    id: string;
    name: string;
    timestamp: number;
}

export interface DanceVideo {
    id: string;
    youtube_video_id: string;
    youtube_title?: string;
    dance_name: string;
    date: string;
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
    async create(videoData: Omit<DanceVideo, 'id' | 'number_of_moves' | 'created_at' | 'updated_at'>, moves: Omit<DanceMove, 'id'>[]): Promise<DanceVideo> {
        try {
            const id = generateId();
            const now = serverTimestamp();

            const video = {
                id,
                ...videoData,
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

            return { ...video, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), moves: moves.map((m, i) => ({ id: `move-${i}`, ...m })) };
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Update video and optionally its moves
     */
    async update(videoId: string, updates: Partial<DanceVideo>, newMoves?: Omit<DanceMove, 'id'>[]): Promise<DanceVideo> {
        try {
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
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Delete video and all its moves
     */
    async delete(videoId: string): Promise<void> {
        try {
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
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Get every video with its moves loaded
     */
    // Callers share the cached array and videos, so they must not mutate them.
    // ponytail: one load reads every video and move (ADR-0002); storing moves as an array on the video document cuts it to one read per video.
    getAll(): Promise<DanceVideo[]> {
        return this.cache.get();
    }

    // Writers clear it; the TTL only bounds how long the backfill script's writes take to show.
    private cache = cached(async () => {
        const snapshot = await this.collection.get();

        return Promise.all(
            snapshot.docs.map(async doc => {
                const video = { id: doc.id, ...doc.data() } as DanceVideo;
                const movesSnapshot = await doc.ref.collection('moves').get();
                video.moves = movesSnapshot.docs.map(m => ({ id: m.id, ...m.data() } as DanceMove));
                return video;
            })
        );
    }, 15 * 60 * 1000);

    /**
     * Rename a tag (dance name or move name) across all videos
     */
    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string): Promise<number> {
        try {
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
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Delete a tag
     */
    async deleteTag(tagType: 'dance' | 'move', name: string): Promise<number> {
        try {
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
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Rename a category
     */
    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string): Promise<number> {
        try {
            const field = categoryType === 'class' ? 'class_level' : 'event';
            const snapshot = await this.collection.where(field, '==', oldName).get();

            if (snapshot.empty) return 0;

            const batch = getBatch();
            snapshot.docs.forEach(doc => {
                batch.update(doc.ref, { [field]: newName, updated_at: serverTimestamp() });
            });

            await batch.commit();
            return snapshot.size;
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Delete a category
     */
    async deleteCategory(categoryType: 'class' | 'event', name: string): Promise<number> {
        try {
            const field = categoryType === 'class' ? 'class_level' : 'event';
            const snapshot = await this.collection.where(field, '==', name).get();

            if (snapshot.empty) return 0;

            const batch = getBatch();
            snapshot.docs.forEach(doc => {
                batch.update(doc.ref, { [field]: '', updated_at: serverTimestamp() });
            });

            await batch.commit();
            return snapshot.size;
        } finally {
            this.cache.clear();
        }
    }
}

// Export singleton instance
export const videoService = new VideoService();
