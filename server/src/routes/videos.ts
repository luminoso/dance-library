import { Router, Request, Response, NextFunction } from 'express';
import { requireAdmin } from '../middleware/auth';
import { videoService } from '../services/videoService';
import { queryVideos, Filter } from '../services/videoQuery';
import { readVideo } from '../services/videoRead';
import { auditService } from '../services/auditService';
import { diffVideo } from '../services/videoDiff';
import { transformVideo, transformAuditEntry } from '../utils/transformers';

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
        const { facets } = queryVideos(await videoService.getAll(), (req as any).user || null, {}, 1, 0);

        // The Library reads filterOptions.dances, this route's callers read taxonomy.danceTypes.
        res.json({
            danceTypes: facets.dances,
            moves: facets.moves,
            classLevels: facets.classLevels,
            events: facets.events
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
        // A forbidden Video is reported as missing so the response does not confirm it exists.
        const video = await readVideo((req as any).user, req.params.id);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        res.json(video);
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
        const { page = '1', perPage = '20', generalSearch, danceType, move, context, sortBy = 'date_desc' } = req.query;

        const filter: Filter = {
            generalSearch: generalSearch as string,
            danceType: danceType as string,
            move: move as string,
            context: context as string,
            sortBy: sortBy as string
        };

        const result = queryVideos(
            await videoService.getAll(),
            (req as any).user || null,
            filter,
            parseInt(page as string),
            parseInt(perPage as string)
        );

        res.json({
            paginatedVideos: {
                data: result.videos.map(transformVideo),
                total: result.total
            },
            filterOptions: result.facets
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/videos
 * Create a new video (admin only)
 */
router.post('/', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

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
            const { facets } = queryVideos(await videoService.getAll(), user, {}, 1, 0);

            // Check if dance type is new (count === 1 means it was just added)
            const danceTypeEntry = facets.dances.find(d => d.name === danceName);
            if (danceTypeEntry && danceTypeEntry.count === 1) {
                await auditService.log({
                    user_name: user.name,
                    kind: 'addedTag',
                    operands: { tagType: 'dance', name: danceName }
                });
            }

            // Check if class level is new
            if (classLevel) {
                const classLevelEntry = facets.classLevels.find(c => c.name === classLevel);
                if (classLevelEntry && classLevelEntry.count === 1) {
                    await auditService.log({
                        user_name: user.name,
                        kind: 'addedCategory',
                        operands: { categoryType: 'class', name: classLevel }
                    });
                }
            }

            // Check if event is new
            if (event) {
                const eventEntry = facets.events.find(e => e.name === event);
                if (eventEntry && eventEntry.count === 1) {
                    await auditService.log({
                        user_name: user.name,
                        kind: 'addedCategory',
                        operands: { categoryType: 'event', name: event }
                    });
                }
            }

            // Check for new moves
            if (moves && Array.isArray(moves)) {
                const uniqueMoveNames = [...new Set(moves.map((m: any) => m.name))];
                for (const moveName of uniqueMoveNames) {
                    const moveEntry = facets.moves.find(m => m.name === moveName);
                    if (moveEntry && moveEntry.count === 1) {
                        await auditService.log({
                            user_name: user.name,
                            kind: 'addedTag',
                            operands: { tagType: 'move', name: moveName }
                        });
                    }
                }
            }

            const auditEntry = await auditService.log({
                user_name: user.name,
                kind: 'uploadedVideo',
                operands: { danceName }
            });

            res.json({
                newVideo: transformVideo(newVideo),
                newAuditLogEntry: transformAuditEntry(auditEntry)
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
router.put('/:id', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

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

            const auditEntry = await auditService.log({
                user_name: user.name,
                kind: 'updatedVideo',
                operands: { danceName, changes: diffVideo(existingVideo, updatedVideo) }
            });

            res.json({
                updatedVideo: transformVideo(updatedVideo),
                newAuditLogEntry: transformAuditEntry(auditEntry)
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
router.delete('/:id', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        const { id } = req.params;

        // Get video info before deleting
        const video = await videoService.getById(id);

        if (!video) {
            return res.status(404).json({ message: 'Video not found' });
        }

        try {
            // Delete video (also deletes associated moves)
            await videoService.delete(id);

            const auditEntry = await auditService.log({
                user_name: user.name,
                kind: 'deletedVideo',
                operands: { danceName: video.dance_name }
            });

            res.json({
                newAuditLogEntry: transformAuditEntry(auditEntry)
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
