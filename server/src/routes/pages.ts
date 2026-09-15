import { Router, Request, Response, NextFunction } from 'express';
import { readVideo } from '../services/videoRead';
import { describeVideo, generateVideoPageHTML, SITE_DESCRIPTION, SITE_TITLE } from '../utils/pageTags';

const router = Router();

/**
 * GET /video/:id
 * Serve video page with dynamic OG meta tags
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.headers['x-forwarded-host'] || req.headers.host || 'example.web.app';
        const baseUrl = `${protocol}://${host}`;

        const video = await readVideo(null, id);

        const tags = video
            ? describeVideo(video, baseUrl)
            : {
                title: SITE_TITLE,
                description: SITE_DESCRIPTION,
                image: `${baseUrl}/og-image.jpg`,
                url: `${baseUrl}/video/${id}`
            };

        res.setHeader('Content-Type', 'text/html');
        res.send(generateVideoPageHTML(tags));
    } catch (error) {
        console.error('[GET /video/:id] Error:', error);
        next(error);
    }
});

export default router;
