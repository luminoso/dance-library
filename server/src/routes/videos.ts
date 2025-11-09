import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * GET /api/videos/taxonomy
 * Get all unique taxonomy data (dance types, moves, class levels, events)
 */
router.get('/taxonomy', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const db = getDb();

        // Get dance types with counts
        const danceTypes = await db.all(`
            SELECT dance_name as name, COUNT(*) as count
            FROM dance_videos
            GROUP BY dance_name
            ORDER BY dance_name
        `);

        // Get moves with counts
        const moves = await db.all(`
            SELECT m.name, v.dance_name as dance, COUNT(*) as count
            FROM dance_moves m
            JOIN dance_videos v ON m.video_id = v.id
            GROUP BY m.name, v.dance_name
            ORDER BY m.name
        `);

        // Get class levels with counts
        const classLevels = await db.all(`
            SELECT class_level as name, COUNT(*) as count
            FROM dance_videos
            WHERE class_level IS NOT NULL
            GROUP BY class_level
            ORDER BY class_level
        `);

        // Get events with counts
        const events = await db.all(`
            SELECT event as name, COUNT(*) as count
            FROM dance_videos
            WHERE event IS NOT NULL
            GROUP BY event
            ORDER BY event
        `);

        res.json({
            danceTypes,
            moves,
            classLevels,
            events
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/videos/:id
 * Get a single video by ID
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const db = getDb();

        const video = await db.get('SELECT * FROM dance_videos WHERE id = ?', [id]);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        // Get moves for this video
        const moves = await db.all(
            'SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp',
            [id]
        );

        res.json({
            ...video,
            moves: moves || []
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/videos
 * Get filtered and paginated videos
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const {
            page = '1',
            perPage = '20',
            generalSearch,
            danceType,
            move,
            dateRange,
            customDate,
            context,
            sortBy = 'dateAdded_desc'
        } = req.query;

        const pageNum = parseInt(page as string);
        const perPageNum = parseInt(perPage as string);
        const offset = (pageNum - 1) * perPageNum;

        const db = getDb();

        // Build WHERE clauses
        const whereClauses: string[] = ['1=1'];
        const params: any[] = [];

        // General search
        if (generalSearch) {
            whereClauses.push('(v.dance_name LIKE ? OR v.description LIKE ?)');
            const searchTerm = `%${generalSearch}%`;
            params.push(searchTerm, searchTerm);
        }

        // Dance type filter
        if (danceType) {
            whereClauses.push('v.dance_name = ?');
            params.push(danceType);
        }

        // Move filter
        if (move) {
            whereClauses.push('EXISTS (SELECT 1 FROM dance_moves WHERE video_id = v.id AND name = ?)');
            params.push(move);
        }

        // Date range filter
        if (dateRange && dateRange !== 'all') {
            const now = new Date();
            let cutoffDate: Date;

            switch (dateRange) {
                case '2w':
                    cutoffDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
                    break;
                case '2m':
                    cutoffDate = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
                    break;
                case '6m':
                    cutoffDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
                    break;
                case '1y':
                    cutoffDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
                    break;
                case 'custom':
                    if (customDate) {
                        cutoffDate = new Date(customDate as string);
                    } else {
                        cutoffDate = new Date(0);
                    }
                    break;
                default:
                    cutoffDate = new Date(0);
            }

            whereClauses.push('v.date >= ?');
            params.push(cutoffDate.toISOString());
        }

        // Context filter (class level or event)
        if (context) {
            const [type, value] = (context as string).split(':');
            if (type === 'class') {
                whereClauses.push('v.class_level = ?');
                params.push(value);
            } else if (type === 'event') {
                whereClauses.push('v.event = ?');
                params.push(value);
            }
        }

        const whereClause = whereClauses.join(' AND ');

        // Build ORDER BY clause
        let orderByClause = 'v.date_added DESC';
        switch (sortBy) {
            case 'dateAdded_asc':
                orderByClause = 'v.date_added ASC';
                break;
            case 'dateAdded_desc':
                orderByClause = 'v.date_added DESC';
                break;
            case 'videoLength_asc':
                orderByClause = 'v.video_length ASC';
                break;
            case 'videoLength_desc':
                orderByClause = 'v.video_length DESC';
                break;
            case 'numberOfMoves_asc':
                orderByClause = 'move_count ASC';
                break;
            case 'numberOfMoves_desc':
                orderByClause = 'move_count DESC';
                break;
        }

        // Get total count
        const countResult = await db.get(
            `SELECT COUNT(*) as total FROM dance_videos v WHERE ${whereClause}`,
            params
        );
        const total = countResult?.total || 0;

        // Get paginated videos with move counts
        const videos = await db.all(`
            SELECT 
                v.*,
                (SELECT COUNT(*) FROM dance_moves WHERE video_id = v.id) as move_count
            FROM dance_videos v
            WHERE ${whereClause}
            ORDER BY ${orderByClause}
            LIMIT ? OFFSET ?
        `, [...params, perPageNum, offset]);

        // Get moves for each video
        const videosWithMoves = await Promise.all(
            videos.map(async (video: any) => {
                const moves = await db.all(
                    'SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp',
                    [video.id]
                );
                return {
                    ...video,
                    numberOfMoves: video.move_count,
                    moves: moves || []
                };
            })
        );

        // Calculate filter options with counts based on current filters
        const dances = await db.all(`
            SELECT dance_name as name, COUNT(*) as count
            FROM dance_videos v
            WHERE ${whereClause}
            GROUP BY dance_name
            ORDER BY dance_name
        `, params);

        const movesData = await db.all(`
            SELECT m.name, v.dance_name as dance, COUNT(*) as count
            FROM dance_moves m
            JOIN dance_videos v ON m.video_id = v.id
            WHERE ${whereClause}
            GROUP BY m.name, v.dance_name
            ORDER BY m.name
        `, params);

        const classLevels = await db.all(`
            SELECT class_level as name, COUNT(*) as count
            FROM dance_videos v
            WHERE class_level IS NOT NULL AND ${whereClause}
            GROUP BY class_level
            ORDER BY class_level
        `, params);

        const events = await db.all(`
            SELECT event as name, COUNT(*) as count
            FROM dance_videos v
            WHERE event IS NOT NULL AND ${whereClause}
            GROUP BY event
            ORDER BY event
        `, params);

        res.json({
            paginatedVideos: {
                data: videosWithMoves,
                total
            },
            filterOptions: {
                dances,
                moves: movesData,
                classLevels,
                events
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/videos
 * Create a new video (admin only)
 */
router.post('/', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (user.role !== 'admin') {
            return res.status(403).json({ message: 'Permission Denied: Admin access required' });
        }

        const { youtubeVideoId, danceName, date, videoLength, moves, classLevel, event, description } = req.body;

        if (!youtubeVideoId || !danceName || !date || !videoLength) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        const db = getDb();

        // Generate video ID
        const videoId = `v${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const dateAdded = new Date().toISOString();

        // Insert video
        await db.run(`
            INSERT INTO dance_videos (
                id, youtube_video_id, dance_name, date, video_length,
                class_level, event, description, date_added
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [videoId, youtubeVideoId, danceName, date, videoLength, classLevel || null, event || null, description || null, dateAdded]);

        // Insert moves
        if (moves && Array.isArray(moves)) {
            for (const move of moves) {
                const moveId = `m${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                await db.run(
                    'INSERT INTO dance_moves (id, video_id, name, timestamp) VALUES (?, ?, ?, ?)',
                    [moveId, videoId, move.name, move.timestamp]
                );
            }
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Uploaded video for dance: ${danceName}.`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, user.name, action]
        );

        // Get the created video with moves
        const createdVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [videoId]);
        const createdMoves = await db.all('SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [videoId]);

        res.json({
            newVideo: {
                ...createdVideo,
                moves: createdMoves || []
            },
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: user.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/videos/:id
 * Update an existing video (admin only)
 */
router.put('/:id', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (user.role !== 'admin') {
            return res.status(403).json({ message: 'Permission Denied: Admin access required' });
        }

        const { id } = req.params;
        const { youtubeVideoId, danceName, date, videoLength, moves, classLevel, event, description } = req.body;

        const db = getDb();

        // Update video
        await db.run(`
            UPDATE dance_videos
            SET youtube_video_id = ?, dance_name = ?, date = ?, video_length = ?,
                class_level = ?, event = ?, description = ?
            WHERE id = ?
        `, [youtubeVideoId, danceName, date, videoLength, classLevel || null, event || null, description || null, id]);

        // Delete old moves and insert new ones
        await db.run('DELETE FROM dance_moves WHERE video_id = ?', [id]);

        if (moves && Array.isArray(moves)) {
            for (const move of moves) {
                const moveId = `m${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                await db.run(
                    'INSERT INTO dance_moves (id, video_id, name, timestamp) VALUES (?, ?, ?, ?)',
                    [moveId, id, move.name, move.timestamp]
                );
            }
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Updated video for dance: ${danceName}.`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, user.name, action]
        );

        // Get updated video
        const updatedVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [id]);
        const updatedMoves = await db.all('SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [id]);

        res.json({
            updatedVideo: {
                ...updatedVideo,
                moves: updatedMoves || []
            },
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: user.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/videos/:id
 * Delete a video (admin only)
 */
router.delete('/:id', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (user.role !== 'admin') {
            return res.status(403).json({ message: 'Permission Denied: Admin access required' });
        }

        const { id } = req.params;
        const db = getDb();

        // Get video info before deleting
        const video = await db.get('SELECT dance_name FROM dance_videos WHERE id = ?', [id]);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        // Delete video (cascade will delete moves)
        await db.run('DELETE FROM dance_videos WHERE id = ?', [id]);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Deleted video for dance: ${video.dance_name}.`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, user.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: user.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
