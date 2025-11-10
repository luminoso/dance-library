import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Validate YouTube video ID
 * Must be exactly 11 characters long and contain only alphanumeric characters, hyphens, and underscores
 */
const isValidYoutubeVideoId = (videoId: string | null | undefined): boolean => {
    if (!videoId) return false;
    // YouTube video IDs are exactly 11 characters and contain alphanumeric, hyphen, and underscore
    const validPattern = /^[A-Za-z0-9_-]{11}$/;
    return validPattern.test(videoId);
};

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

        // Map snake_case database columns to camelCase for frontend
        res.json({
            id: video.id,
            youtubeVideoId: video.youtube_video_id,
            danceName: video.dance_name,
            date: video.date,
            dateAdded: video.date_added,
            videoLength: video.video_length,
            numberOfMoves: video.number_of_moves,
            classLevel: video.class_level,
            event: video.event,
            description: video.description,
            uploadedBy: video.uploaded_by,
            createdAt: video.created_at,
            updatedAt: video.updated_at,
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

        // Get moves for each video and map to camelCase
        const videosWithMoves = await Promise.all(
            videos.map(async (video: any) => {
                const moves = await db.all(
                    'SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp',
                    [video.id]
                );
                return {
                    id: video.id,
                    youtubeVideoId: video.youtube_video_id,
                    danceName: video.dance_name,
                    date: video.date,
                    dateAdded: video.date_added,
                    videoLength: video.video_length,
                    numberOfMoves: video.move_count,
                    classLevel: video.class_level,
                    event: video.event,
                    description: video.description,
                    uploadedBy: video.uploaded_by,
                    createdAt: video.created_at,
                    updatedAt: video.updated_at,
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

        console.log('[POST /api/videos] Received request:', { youtubeVideoId, danceName, date, videoLength, movesCount: moves?.length });

        // Validate required fields
        if (!youtubeVideoId) {
            console.error('[POST /api/videos] Missing YouTube Video ID');
            return res.status(400).json({ message: 'Missing required field: YouTube Video ID' });
        }
        if (!isValidYoutubeVideoId(youtubeVideoId)) {
            console.error('[POST /api/videos] Invalid YouTube Video ID:', youtubeVideoId);
            return res.status(400).json({ message: 'Invalid YouTube Video ID format. Must be exactly 11 characters.' });
        }
        if (!danceName) {
            console.error('[POST /api/videos] Missing Dance Name');
            return res.status(400).json({ message: 'Missing required field: Dance Name' });
        }
        if (!date) {
            console.error('[POST /api/videos] Missing Date');
            return res.status(400).json({ message: 'Missing required field: Date' });
        }
        if (videoLength === undefined || videoLength === null || videoLength === 0) {
            console.error('[POST /api/videos] Invalid or missing Video Length:', videoLength);
            return res.status(400).json({ message: 'Missing or invalid Video Length. Please wait for the video duration to load from YouTube.' });
        }

        const db = getDb();

        // Generate video ID
        const videoId = `v${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const dateAdded = new Date().toISOString();

        try {
            // Insert video
            await db.run(`
                INSERT INTO dance_videos (
                    id, youtube_video_id, dance_name, date, video_length,
                    class_level, event, description, date_added, uploaded_by
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [videoId, youtubeVideoId, danceName, date, videoLength, classLevel || null, event || null, description || null, dateAdded, user.id]);
        } catch (dbError: any) {
            console.error('[POST /api/videos] Failed to insert video:', dbError);
            return res.status(500).json({
                message: `Failed to save video to database: ${dbError.message || 'Unknown database error'}`
            });
        }

        // Insert moves
        if (moves && Array.isArray(moves)) {
            try {
                for (const move of moves) {
                    const moveId = `m${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                    await db.run(
                        'INSERT INTO dance_moves (id, video_id, name, timestamp) VALUES (?, ?, ?, ?)',
                        [moveId, videoId, move.name, move.timestamp]
                    );
                }
            } catch (dbError: any) {
                console.error('[POST /api/videos] Failed to insert moves:', dbError);
                // Rollback: delete the video we just created
                await db.run('DELETE FROM dance_videos WHERE id = ?', [videoId]);
                return res.status(500).json({
                    message: `Failed to save dance moves: ${dbError.message || 'Unknown database error'}`
                });
            }
        }

        // Check for new taxonomy entries
        const taxonomyAuditEntries: any[] = [];

        // Check if dance type is new
        const existingDance = await db.get('SELECT COUNT(*) as count FROM dance_videos WHERE dance_name = ? AND id != ?', [danceName, videoId]);
        if (existingDance.count === 0) {
            const taxAuditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const taxTimestamp = new Date().toISOString();
            const taxAction = `Added new dance type: "${danceName}" (via video upload).`;

            await db.run(
                'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
                [taxAuditId, taxTimestamp, user.name, taxAction]
            );

            taxonomyAuditEntries.push({
                id: taxAuditId,
                timestamp: taxTimestamp,
                userName: user.name,
                action: taxAction
            });
        }

        // Check if class level is new
        if (classLevel) {
            const existingClass = await db.get('SELECT COUNT(*) as count FROM dance_videos WHERE class_level = ?', [classLevel]);
            if (existingClass.count === 0) {
                const taxAuditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                const taxTimestamp = new Date().toISOString();
                const taxAction = `Added new class level: "${classLevel}" (via video upload).`;

                await db.run(
                    'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
                    [taxAuditId, taxTimestamp, user.name, taxAction]
                );

                taxonomyAuditEntries.push({
                    id: taxAuditId,
                    timestamp: taxTimestamp,
                    userName: user.name,
                    action: taxAction
                });
            }
        }

        // Check if event is new
        if (event) {
            const existingEvent = await db.get('SELECT COUNT(*) as count FROM dance_videos WHERE event = ?', [event]);
            if (existingEvent.count === 0) {
                const taxAuditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                const taxTimestamp = new Date().toISOString();
                const taxAction = `Added new event: "${event}" (via video upload).`;

                await db.run(
                    'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
                    [taxAuditId, taxTimestamp, user.name, taxAction]
                );

                taxonomyAuditEntries.push({
                    id: taxAuditId,
                    timestamp: taxTimestamp,
                    userName: user.name,
                    action: taxAction
                });
            }
        }

        // Check for new moves
        if (moves && Array.isArray(moves)) {
            const uniqueMoveNames = [...new Set(moves.map((m: any) => m.name))];
            for (const moveName of uniqueMoveNames) {
                const existingMove = await db.get('SELECT COUNT(*) as count FROM dance_moves WHERE name = ?', [moveName]);
                if (existingMove.count === 0) {
                    const taxAuditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                    const taxTimestamp = new Date().toISOString();
                    const taxAction = `Added new move: "${moveName}" (via video upload).`;

                    await db.run(
                        'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
                        [taxAuditId, taxTimestamp, user.name, taxAction]
                    );

                    taxonomyAuditEntries.push({
                        id: taxAuditId,
                        timestamp: taxTimestamp,
                        userName: user.name,
                        action: taxAction
                    });
                }
            }
        }

        // Create audit log
        try {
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
                    id: createdVideo.id,
                    youtubeVideoId: createdVideo.youtube_video_id,
                    danceName: createdVideo.dance_name,
                    date: createdVideo.date,
                    dateAdded: createdVideo.date_added,
                    videoLength: createdVideo.video_length,
                    numberOfMoves: createdVideo.number_of_moves,
                    classLevel: createdVideo.class_level,
                    event: createdVideo.event,
                    description: createdVideo.description,
                    uploadedBy: createdVideo.uploaded_by,
                    createdAt: createdVideo.created_at,
                    updatedAt: createdVideo.updated_at,
                    moves: createdMoves || []
                },
                newAuditLogEntry: {
                    id: auditId,
                    timestamp,
                    userName: user.name,
                    action
                }
            });
        } catch (auditError: any) {
            console.error('[POST /api/videos] Failed to create audit log:', auditError);
            // Don't fail the request if audit log fails, just log it
            const createdVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [videoId]);
            const createdMoves = await db.all('SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [videoId]);

            res.json({
                newVideo: {
                    id: createdVideo.id,
                    youtubeVideoId: createdVideo.youtube_video_id,
                    danceName: createdVideo.dance_name,
                    date: createdVideo.date,
                    dateAdded: createdVideo.date_added,
                    videoLength: createdVideo.video_length,
                    numberOfMoves: createdVideo.number_of_moves,
                    classLevel: createdVideo.class_level,
                    event: createdVideo.event,
                    description: createdVideo.description,
                    uploadedBy: createdVideo.uploaded_by,
                    createdAt: createdVideo.created_at,
                    updatedAt: createdVideo.updated_at,
                    moves: createdMoves || []
                },
                newAuditLogEntry: null
            });
        }
    } catch (error: any) {
        console.error('[POST /api/videos] Unexpected error:', error);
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

        // Validate required fields
        if (!youtubeVideoId) {
            return res.status(400).json({ message: 'Missing required field: YouTube Video ID' });
        }
        if (!isValidYoutubeVideoId(youtubeVideoId)) {
            return res.status(400).json({ message: 'Invalid YouTube Video ID format. Must be exactly 11 characters.' });
        }
        if (!danceName) {
            return res.status(400).json({ message: 'Missing required field: Dance Name' });
        }
        if (!date) {
            return res.status(400).json({ message: 'Missing required field: Date' });
        }
        if (videoLength === undefined || videoLength === null) {
            return res.status(400).json({ message: 'Missing required field: Video Length' });
        }

        const db = getDb();

        // Get existing video data for comparison
        const existingVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [id]);
        if (!existingVideo) {
            return res.status(404).json({ message: 'Video not found' });
        }

        // Get existing moves for comparison
        const existingMoves = await db.all('SELECT name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [id]);

        try {
            // Update video
            await db.run(`
                UPDATE dance_videos
                SET youtube_video_id = ?, dance_name = ?, date = ?, video_length = ?,
                    class_level = ?, event = ?, description = ?
                WHERE id = ?
            `, [youtubeVideoId, danceName, date, videoLength, classLevel || null, event || null, description || null, id]);
        } catch (dbError: any) {
            console.error('[PUT /api/videos] Failed to update video:', dbError);
            return res.status(500).json({
                message: `Failed to update video in database: ${dbError.message || 'Unknown database error'}`
            });
        }

        try {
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
        } catch (dbError: any) {
            console.error('[PUT /api/videos] Failed to update moves:', dbError);
            return res.status(500).json({
                message: `Failed to update dance moves: ${dbError.message || 'Unknown database error'}`
            });
        }

        // Detect changes for audit log
        const changes: string[] = [];

        if (existingVideo.youtube_video_id !== youtubeVideoId) {
            changes.push(`YouTube ID: "${existingVideo.youtube_video_id}" → "${youtubeVideoId}"`);
        }
        if (existingVideo.dance_name !== danceName) {
            changes.push(`Dance: "${existingVideo.dance_name}" → "${danceName}"`);
        }
        if (existingVideo.date !== date) {
            changes.push(`Date: "${existingVideo.date}" → "${date}"`);
        }
        if (existingVideo.video_length !== videoLength) {
            changes.push(`Length: ${existingVideo.video_length}s → ${videoLength}s`);
        }
        if (existingVideo.class_level !== (classLevel || null)) {
            const oldVal = existingVideo.class_level || 'none';
            const newVal = classLevel || 'none';
            changes.push(`Class: "${oldVal}" → "${newVal}"`);
        }
        if (existingVideo.event !== (event || null)) {
            const oldVal = existingVideo.event || 'none';
            const newVal = event || 'none';
            changes.push(`Event: "${oldVal}" → "${newVal}"`);
        }
        if (existingVideo.description !== (description || null)) {
            changes.push(`Description updated`);
        }

        // Check for move changes
        const oldMoveNames = existingMoves.map((m: any) => m.name).sort();
        const newMoveNames = (moves || []).map((m: any) => m.name).sort();

        const addedMoves = newMoveNames.filter((m: string) => !oldMoveNames.includes(m));
        const removedMoves = oldMoveNames.filter((m: string) => !newMoveNames.includes(m));

        if (addedMoves.length > 0) {
            changes.push(`Added moves: ${addedMoves.join(', ')}`);
        }
        if (removedMoves.length > 0) {
            changes.push(`Removed moves: ${removedMoves.join(', ')}`);
        }

        // Create audit log
        try {
            const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const timestamp = new Date().toISOString();
            let action = `Updated video: ${danceName}.`;
            let details = null;

            if (changes.length > 0) {
                action = `Updated video: ${danceName}. Changes: ${changes.join('; ')}.`;
                details = JSON.stringify({ changes });
            }

            await db.run(
                'INSERT INTO audit_log (id, timestamp, user_name, action, details) VALUES (?, ?, ?, ?, ?)',
                [auditId, timestamp, user.name, action, details]
            );

            // Get updated video
            const updatedVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [id]);
            const updatedMoves = await db.all('SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [id]);

            res.json({
                updatedVideo: {
                    id: updatedVideo.id,
                    youtubeVideoId: updatedVideo.youtube_video_id,
                    danceName: updatedVideo.dance_name,
                    date: updatedVideo.date,
                    dateAdded: updatedVideo.date_added,
                    videoLength: updatedVideo.video_length,
                    numberOfMoves: updatedVideo.number_of_moves,
                    classLevel: updatedVideo.class_level,
                    event: updatedVideo.event,
                    description: updatedVideo.description,
                    uploadedBy: updatedVideo.uploaded_by,
                    createdAt: updatedVideo.created_at,
                    updatedAt: updatedVideo.updated_at,
                    moves: updatedMoves || []
                },
                newAuditLogEntry: {
                    id: auditId,
                    timestamp,
                    userName: user.name,
                    action
                }
            });
        } catch (auditError: any) {
            console.error('[PUT /api/videos] Failed to create audit log:', auditError);
            // Don't fail the request if audit log fails, just log it
            const updatedVideo = await db.get('SELECT * FROM dance_videos WHERE id = ?', [id]);
            const updatedMoves = await db.all('SELECT id, name, timestamp FROM dance_moves WHERE video_id = ? ORDER BY timestamp', [id]);

            res.json({
                updatedVideo: {
                    id: updatedVideo.id,
                    youtubeVideoId: updatedVideo.youtube_video_id,
                    danceName: updatedVideo.dance_name,
                    date: updatedVideo.date,
                    dateAdded: updatedVideo.date_added,
                    videoLength: updatedVideo.video_length,
                    numberOfMoves: updatedVideo.number_of_moves,
                    classLevel: updatedVideo.class_level,
                    event: updatedVideo.event,
                    description: updatedVideo.description,
                    uploadedBy: updatedVideo.uploaded_by,
                    createdAt: updatedVideo.created_at,
                    updatedAt: updatedVideo.updated_at,
                    moves: updatedMoves || []
                },
                newAuditLogEntry: null
            });
        }
    } catch (error: any) {
        console.error('[PUT /api/videos] Unexpected error:', error);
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

        try {
            // Delete video (cascade will delete moves)
            await db.run('DELETE FROM dance_videos WHERE id = ?', [id]);
        } catch (dbError: any) {
            console.error('[DELETE /api/videos] Failed to delete video:', dbError);
            return res.status(500).json({
                message: `Failed to delete video from database: ${dbError.message || 'Unknown database error'}`
            });
        }

        // Create audit log
        try {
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
        } catch (auditError: any) {
            console.error('[DELETE /api/videos] Failed to create audit log:', auditError);
            // Don't fail the request if audit log fails
            res.json({
                newAuditLogEntry: null
            });
        }
    } catch (error: any) {
        console.error('[DELETE /api/videos] Unexpected error:', error);
        next(error);
    }
});

export default router;
