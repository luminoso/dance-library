import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, optionalAuthenticateToken } from '../middleware/auth';
import { videoService } from '../services/videoService';
import { auditService } from '../services/auditService';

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
        const taxonomy = await videoService.getTaxonomy();

        res.json({
            danceTypes: taxonomy.danceTypes,
            moves: taxonomy.moves,
            classLevels: taxonomy.classLevels,
            events: taxonomy.events
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/videos/:id
 * Get a single video by ID
 */
router.get('/:id', optionalAuthenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const user = (req as any).user;

        const video = await videoService.getById(id);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        // Check visibility
        let isVisible = true;
        if (video.class_level || video.event) {
            if (!user) {
                isVisible = false;
            } else if (user.role !== 'admin') {
                const allowedClasses = user.allowed_classes || [];
                const hasEventAccess = user.has_event_access || false;

                const hasClassAccess = video.class_level ? allowedClasses.includes(video.class_level) : false;
                const hasEventAccessRight = video.event ? hasEventAccess : false;

                // If video has class, need class access. If video has event, need event access.
                // If has both, need at least one? Or both?
                // Logic in getFiltered was:
                // 1. No class/event -> visible
                // 2. Has class -> need class access
                // 3. Has event -> need event access
                // If it has BOTH, the getFiltered logic (OR) says: if class match OR event match -> visible.

                const matchesClass = video.class_level ? allowedClasses.includes(video.class_level) : false;
                const matchesEvent = video.event ? hasEventAccess : false;

                // If it has only class -> matchesClass
                // If it has only event -> matchesEvent
                // If it has both -> matchesClass || matchesEvent

                if (video.class_level && !video.event) isVisible = matchesClass;
                else if (!video.class_level && video.event) isVisible = matchesEvent;
                else if (video.class_level && video.event) isVisible = matchesClass || matchesEvent;
            }
        }

        if (!isVisible) {
            return res.status(403).json({ message: 'Access denied to this video' });
        }

        // Map to camelCase for frontend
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
            moves: video.moves || []
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/videos
 * Get filtered and paginated videos
 */
router.get('/', optionalAuthenticateToken, async (req: Request, res: Response, next: NextFunction) => {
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
            sortBy = 'date_desc'
        } = req.query;

        const pageNum = parseInt(page as string);
        const perPageNum = parseInt(perPage as string);

        // Build filter object
        const filters: any = {
            page: pageNum,
            perPage: perPageNum,
            sortBy: sortBy as string
        };

        if (generalSearch) {
            filters.generalSearch = generalSearch as string;
        }

        if (danceType) {
            filters.danceType = danceType as string;
        }

        if (move) {
            filters.move = move as string;
        }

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

            filters.dateFrom = cutoffDate.toISOString();
        }

        if (context) {
            const [type, value] = (context as string).split(':');
            if (type === 'class') {
                filters.classLevel = value;
            } else if (type === 'event') {
                filters.eventName = value;
            }
        }

        // Add user access info
        const user = (req as any).user;
        if (user) {
            filters.userAccess = {
                isAdmin: user.role === 'admin',
                allowedClasses: user.allowed_classes || [],
                hasEventAccess: user.has_event_access || false
            };
        } else {
            filters.userAccess = {
                isAdmin: false,
                allowedClasses: [],
                hasEventAccess: false
            };
        }

        const result = await videoService.getFiltered(filters);

        // Map videos to camelCase for frontend
        const mappedVideos = result.videos.map(video => ({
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
            moves: video.moves || []
        }));

        // Get taxonomy for filter options (filtered by current query)
        const taxonomy = await videoService.getTaxonomy();

        console.log('[GET /api/videos] 🔍 Response:', {
            videosCount: mappedVideos.length,
            total: result.total,
            filters,
            firstVideo: mappedVideos[0] || 'none'
        });

        res.json({
            paginatedVideos: {
                data: mappedVideos,
                total: result.total
            },
            filterOptions: {
                dances: taxonomy.danceTypes,
                moves: taxonomy.moves,
                classLevels: taxonomy.classLevels,
                events: taxonomy.events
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

        try {
            // Prepare video data (using snake_case for videoService)
            const videoData = {
                youtube_video_id: youtubeVideoId,
                dance_name: danceName,
                date,
                video_length: videoLength,
                class_level: classLevel || '',
                event: event || '',
                description: description || '',
                uploaded_by: user.id
            };

            // Create video with moves
            const newVideo = await videoService.create(videoData, moves || []);

            // Check for new taxonomy entries and create audit logs
            const taxonomy = await videoService.getTaxonomy();

            // Check if dance type is new (count === 1 means it was just added)
            const danceTypeEntry = taxonomy.danceTypes.find((d: any) => d.name === danceName);
            if (danceTypeEntry && danceTypeEntry.count === 1) {
                await auditService.log({
                    user_name: user.name,
                    action: `Added new dance type: "${danceName}" (via video upload).`,
                    details: ''
                });
            }

            // Check if class level is new
            if (classLevel) {
                const classLevelEntry = taxonomy.classLevels.find((c: any) => c.name === classLevel);
                if (classLevelEntry && classLevelEntry.count === 1) {
                    await auditService.log({
                        user_name: user.name,
                        action: `Added new class level: "${classLevel}" (via video upload).`,
                        details: ''
                    });
                }
            }

            // Check if event is new
            if (event) {
                const eventEntry = taxonomy.events.find((e: any) => e.name === event);
                if (eventEntry && eventEntry.count === 1) {
                    await auditService.log({
                        user_name: user.name,
                        action: `Added new event: "${event}" (via video upload).`,
                        details: ''
                    });
                }
            }

            // Check for new moves
            if (moves && Array.isArray(moves)) {
                const uniqueMoveNames = [...new Set(moves.map((m: any) => m.name))];
                for (const moveName of uniqueMoveNames) {
                    const moveEntry = taxonomy.moves.find((m: any) => m.name === moveName);
                    if (moveEntry && moveEntry.count === 1) {
                        await auditService.log({
                            user_name: user.name,
                            action: `Added new move: "${moveName}" (via video upload).`,
                            details: ''
                        });
                    }
                }
            }

            // Create main audit log
            const auditEntry = await auditService.log({
                user_name: user.name,
                action: `Uploaded video for dance: ${danceName}.`,
                details: ''
            });

            res.json({
                newVideo: {
                    id: newVideo.id,
                    youtubeVideoId: newVideo.youtube_video_id,
                    danceName: newVideo.dance_name,
                    date: newVideo.date,
                    dateAdded: newVideo.date_added,
                    videoLength: newVideo.video_length,
                    numberOfMoves: newVideo.number_of_moves,
                    classLevel: newVideo.class_level,
                    event: newVideo.event,
                    description: newVideo.description,
                    uploadedBy: newVideo.uploaded_by,
                    createdAt: newVideo.created_at,
                    updatedAt: newVideo.updated_at,
                    moves: newVideo.moves || []
                },
                newAuditLogEntry: {
                    id: auditEntry.id,
                    timestamp: auditEntry.timestamp,
                    userName: auditEntry.user_name,
                    action: auditEntry.action
                }
            });
        } catch (dbError: any) {
            console.error('[POST /api/videos] Failed to create video:', dbError);
            return res.status(500).json({
                message: `Failed to save video to database: ${dbError.message || 'Unknown database error'}`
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
        const { youtubeVideoId, danceName, date, dateAdded, videoLength, moves, classLevel, event, description } = req.body;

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

        // Get existing video data for comparison
        const existingVideo = await videoService.getById(id);
        if (!existingVideo) {
            return res.status(404).json({ message: 'Video not found' });
        }

        try {
            // Prepare update data (using snake_case for videoService)
            const updates = {
                youtube_video_id: youtubeVideoId,
                dance_name: danceName,
                date,
                date_added: dateAdded,
                video_length: videoLength,
                class_level: classLevel || '',
                event: event || '',
                description: description || ''
            };

            // Update video with new moves
            const updatedVideo = await videoService.update(id, updates, moves || []);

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
            if (dateAdded && existingVideo.date_added !== dateAdded) {
                changes.push(`Date Added: "${existingVideo.date_added}" → "${dateAdded}"`);
            }
            if (existingVideo.video_length !== videoLength) {
                changes.push(`Length: ${existingVideo.video_length}s → ${videoLength}s`);
            }
            if (existingVideo.class_level !== (classLevel || '')) {
                const oldVal = existingVideo.class_level || 'none';
                const newVal = classLevel || 'none';
                changes.push(`Class: "${oldVal}" → "${newVal}"`);
            }
            if (existingVideo.event !== (event || '')) {
                const oldVal = existingVideo.event || 'none';
                const newVal = event || 'none';
                changes.push(`Event: "${oldVal}" → "${newVal}"`);
            }
            if (existingVideo.description !== (description || '')) {
                changes.push(`Description updated`);
            }

            // Check for move changes
            const oldMoveNames = (existingVideo.moves || []).map((m: any) => m.name).sort();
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
            let action = `Updated video: ${danceName}.`;
            let details = '';

            if (changes.length > 0) {
                action = `Updated video: ${danceName}. Changes: ${changes.join('; ')}.`;
                details = JSON.stringify({ changes });
            }

            const auditEntry = await auditService.log({
                user_name: user.name,
                action,
                details
            });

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
                    moves: updatedVideo.moves || []
                },
                newAuditLogEntry: {
                    id: auditEntry.id,
                    timestamp: auditEntry.timestamp,
                    userName: auditEntry.user_name,
                    action: auditEntry.action
                }
            });
        } catch (dbError: any) {
            console.error('[PUT /api/videos] Failed to update video:', dbError);
            return res.status(500).json({
                message: `Failed to update video in database: ${dbError.message || 'Unknown database error'}`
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

        // Get video info before deleting
        const video = await videoService.getById(id);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        try {
            // Delete video (also deletes associated moves)
            await videoService.delete(id);

            // Create audit log
            const auditEntry = await auditService.log({
                user_name: user.name,
                action: `Deleted video for dance: ${video.dance_name}.`,
                details: ''
            });

            res.json({
                newAuditLogEntry: {
                    id: auditEntry.id,
                    timestamp: auditEntry.timestamp,
                    userName: auditEntry.user_name,
                    action: auditEntry.action
                }
            });
        } catch (dbError: any) {
            console.error('[DELETE /api/videos] Failed to delete video:', dbError);
            return res.status(500).json({
                message: `Failed to delete video from database: ${dbError.message || 'Unknown database error'}`
            });
        }
    } catch (error: any) {
        console.error('[DELETE /api/videos] Unexpected error:', error);
        next(error);
    }
});

export default router;
