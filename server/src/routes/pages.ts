import { Router, Request, Response, NextFunction } from 'express';
import { videoService } from '../services/videoService';

const router = Router();

/**
 * Helper to format video duration
 */
const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
        return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Generate HTML page with dynamic OG meta tags for a video
 */
const generateVideoPageHTML = (video: {
    id: string;
    danceName: string;
    description?: string;
    youtubeVideoId: string;
    videoLength?: number;
    numberOfMoves?: number;
    classLevel?: string;
    event?: string;
}, baseUrl: string): string => {
    // Build description
    let ogDescription = video.description || '';

    if (!ogDescription) {
        const parts: string[] = [];
        if (video.numberOfMoves) {
            parts.push(`${video.numberOfMoves} move${video.numberOfMoves > 1 ? 's' : ''}`);
        }
        if (video.videoLength) {
            parts.push(formatDuration(video.videoLength));
        }
        if (video.classLevel) {
            parts.push(video.classLevel);
        }
        if (video.event) {
            parts.push(video.event);
        }
        ogDescription = parts.length > 0
            ? `Dance video: ${parts.join(' · ')}`
            : 'Dance video from the Dance Move Library';
    }

    // Truncate description if too long
    if (ogDescription.length > 200) {
        ogDescription = ogDescription.substring(0, 197) + '...';
    }

    const ogTitle = `${video.danceName} - Dance Move Library`;
    const ogUrl = `${baseUrl}/video/${video.id}`;

    // YouTube thumbnail - try maxresdefault first, browsers will fallback if needed
    const ogImage = `https://img.youtube.com/vi/${video.youtubeVideoId}/maxresdefault.jpg`;
    const ogImageFallback = `https://img.youtube.com/vi/${video.youtubeVideoId}/hqdefault.jpg`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/dancer-favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(ogTitle)}</title>

    <!-- Primary Meta Tags -->
    <meta name="title" content="${escapeHtml(ogTitle)}" />
    <meta name="description" content="${escapeHtml(ogDescription)}" />

    <!-- Open Graph / Facebook / WhatsApp / LinkedIn -->
    <meta property="og:type" content="video.other" />
    <meta property="og:url" content="${escapeHtml(ogUrl)}" />
    <meta property="og:title" content="${escapeHtml(ogTitle)}" />
    <meta property="og:description" content="${escapeHtml(ogDescription)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:width" content="1280" />
    <meta property="og:image:height" content="720" />
    <meta property="og:site_name" content="Dance Move Library" />

    <!-- Twitter -->
    <meta property="twitter:card" content="summary_large_image" />
    <meta property="twitter:url" content="${escapeHtml(ogUrl)}" />
    <meta property="twitter:title" content="${escapeHtml(ogTitle)}" />
    <meta property="twitter:description" content="${escapeHtml(ogDescription)}" />
    <meta property="twitter:image" content="${escapeHtml(ogImage)}" />

    <!-- Video specific meta -->
    <meta property="og:video" content="https://www.youtube.com/embed/${video.youtubeVideoId}" />
    <meta property="og:video:type" content="text/html" />
    <meta property="og:video:width" content="1280" />
    <meta property="og:video:height" content="720" />

    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        ::-webkit-scrollbar { width: 8px; }
        ::-webkit-scrollbar-track { background: #1f2937; }
        ::-webkit-scrollbar-thumb { background: #4f46e5; border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: #6366f1; }
        .loading-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            gap: 1rem;
        }
        .loading-spinner {
            width: 48px;
            height: 48px;
            border: 4px solid #334155;
            border-top-color: #3b82f6;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
        @keyframes spin {
            to { transform: rotate(360deg); }
        }
    </style>
    <script>
        // Redirect browsers to the SPA (served by Firebase Hosting)
        // Crawlers will read the OG meta tags before this executes (they don't run JS)
        (function() {
            // Store the intended path for the SPA to pick up
            var videoPath = window.location.pathname;
            sessionStorage.setItem('pendingVideoPath', videoPath);
            // Redirect to root - Firebase Hosting will serve the SPA
            window.location.replace('/');
        })();
    </script>
</head>
<body class="bg-slate-900 text-slate-100">
    <div id="root">
        <div class="loading-container">
            <div class="loading-spinner"></div>
            <p>Loading...</p>
        </div>
    </div>
</body>
</html>`;
};

/**
 * Helper to escape HTML special characters
 */
const escapeHtml = (text: string): string => {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

/**
 * GET /video/:id
 * Serve video page with dynamic OG meta tags
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        // Determine base URL from request or environment
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.headers['x-forwarded-host'] || req.headers.host || 'example.web.app';
        const baseUrl = `${protocol}://${host}`;

        // Fetch video data
        const video = await videoService.getById(id);

        if (!video) {
            // Video not found - return generic page that will show 404 in React
            return res.send(generateVideoPageHTML({
                id,
                danceName: 'Video Not Found',
                description: 'This video could not be found.',
                youtubeVideoId: 'dQw4w9WgXcQ', // Fallback thumbnail
                numberOfMoves: 0,
            }, baseUrl));
        }

        // Generate and send HTML with dynamic OG tags
        const html = generateVideoPageHTML({
            id: video.id,
            danceName: video.dance_name,
            description: video.description,
            youtubeVideoId: video.youtube_video_id,
            videoLength: video.video_length,
            numberOfMoves: video.number_of_moves,
            classLevel: video.class_level,
            event: video.event,
        }, baseUrl);

        res.setHeader('Content-Type', 'text/html');
        res.send(html);
    } catch (error) {
        console.error('[GET /video/:id] Error:', error);
        next(error);
    }
});

export default router;
