import { db, collections, generateId, serverTimestamp, getBatch, runTransaction } from '../db/firestore.ts';
import { cached } from '../../ttl-cache.ts';
import { becomePublic, replaceClassLevel } from '../../visibility.ts';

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
    // ponytail: per-instance cache, so deploy.sh pins --max-instances 1; scaling out needs shared invalidation (ADR-0002).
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

    // One transaction, so a change that fails part way leaves every Video as it was.
    // shortcut: Firestore caps a request at 10 MiB, tens of thousands of writes; split it when a school gets near that.
    private async write<T>(change: (tx: FirebaseFirestore.Transaction) => Promise<T>): Promise<T> {
        try {
            return await runTransaction(change);
        } finally {
            this.cache.clear();
        }
    }

    /**
     * Find the videos a move is tagged in, in one dance or in all of them
     */
    // Asked per Video, because a collection group query needs an index this project does not deploy.
    private async findMove(tx: FirebaseFirestore.Transaction, name: string, dance?: string) {
        const videos = await tx.get(dance === undefined ? this.collection : this.collection.where('dance_name', '==', dance));
        const found = await Promise.all(videos.docs.map(async ({ ref }) => ({
            ref,
            moves: (await tx.get(ref.collection('moves').where('name', '==', name))).docs,
        })));
        return found.filter(({ moves }) => moves.length > 0);
    }

    /**
     * Rename a tag (dance name or move name) across all videos; a move can be limited to one dance
     */
    async renameTag(tagType: 'dance' | 'move', oldName: string, newName: string, dance?: string): Promise<number> {
        return this.write(async tx => {
            if (tagType === 'dance') {
                const videos = await tx.get(this.collection.where('dance_name', '==', oldName));
                videos.docs.forEach(({ ref }) => tx.update(ref, { dance_name: newName, updated_at: serverTimestamp() }));
                return videos.size;
            }

            const found = await this.findMove(tx, oldName, dance);
            for (const { ref, moves } of found) {
                moves.forEach(move => tx.update(move.ref, { name: newName }));
                tx.update(ref, { updated_at: serverTimestamp() });
            }
            return found.reduce((count, { moves }) => count + moves.length, 0);
        });
    }

    /**
     * Delete a tag: a dance takes its videos with it, a move leaves them and can be limited to one dance
     */
    async deleteTag(tagType: 'dance' | 'move', name: string, dance?: string): Promise<number> {
        return this.write(async tx => {
            if (tagType === 'dance') {
                const videos = await tx.get(this.collection.where('dance_name', '==', name));
                const moves = await Promise.all(videos.docs.map(({ ref }) => tx.get(ref.collection('moves'))));
                for (const { ref } of [...moves.flatMap(({ docs }) => docs), ...videos.docs]) tx.delete(ref);
                return videos.size;
            }

            const found = await this.findMove(tx, name, dance);
            const totals = await Promise.all(found.map(async ({ ref }) => (await tx.get(ref.collection('moves'))).size));
            found.forEach(({ ref, moves }, index) => {
                moves.forEach(move => tx.delete(move.ref));
                tx.update(ref, { number_of_moves: totals[index]! - moves.length, updated_at: serverTimestamp() });
            });
            return found.reduce((count, { moves }) => count + moves.length, 0);
        });
    }

    /**
     * Rename a category, or merge it into an existing one
     */
    async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string): Promise<number> {
        return (await this.replaceCategory(categoryType, oldName, newName, false)).affectedCount;
    }

    /**
     * Delete a category. Changes nothing when that would make videos public, unless makePublic is set.
     */
    async deleteCategory(categoryType: 'class' | 'event', name: string, makePublic: boolean) {
        return this.replaceCategory(categoryType, name, '', makePublic);
    }

    // A Class level is also a name in each User's Access, so both change in the same write.
    private async replaceCategory(categoryType: 'class' | 'event', from: string, to: string, makePublic: boolean) {
        return this.write(async tx => {
            const field = categoryType === 'class' ? 'class_level' : 'event';
            const videos = await tx.get(this.collection.where(field, '==', from));
            const users = categoryType === 'class'
                ? (await tx.get(db.collection(collections.users).where('allowed_classes', 'array-contains', from))).docs
                : [];

            const becomesPublic = becomePublic(videos.docs.map(doc => doc.data()), field, to).length;
            if (becomesPublic > 0 && !makePublic) return { affectedCount: 0, becomesPublic };

            videos.docs.forEach(({ ref }) => tx.update(ref, { [field]: to, updated_at: serverTimestamp() }));
            users.forEach(user => tx.update(user.ref, {
                allowed_classes: replaceClassLevel(user.get('allowed_classes'), from, to),
                updated_at: serverTimestamp(),
            }));
            return { affectedCount: videos.size, becomesPublic };
        });
    }
}

// Export singleton instance
export const videoService = new VideoService();
