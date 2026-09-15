import { Router, Request, Response, NextFunction } from 'express';
import { readVideo } from '../services/videoRead';
import { WireVideo } from '../utils/transformers';

const router = Router();

const SITE_TITLE = 'Dance Move Library';
const SITE_DESCRIPTION = 'Your personal dance video library. Organize, search, and learn dance moves with timestamped video tutorials.';

// App.tsx declares the same key and consumes it after the bounce below (ADR-0001).
const PENDING_VIDEO_PATH_KEY = 'pendingVideoPath';

const escapeHtml = (text: string): string => {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
        return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

interface PageTags {
    title: string;
    description: string;
    image: string;
    url: string;
    youtubeVideoId?: string;
}

const describeVideo = (video: WireVideo, baseUrl: string): PageTags => {
    let description = video.description || '';

    if (!description) {
        const parts: string[] = [];
        if (video.numberOfMoves) {
            parts.push(`${video.numberOfMoves} move${video.numberOfMoves > 1 ? 's' : ''}`);
        }
        if (video.videoLength) {
            parts.push(formatDuration(video.videoLength));
        }
        description = parts.length > 0
            ? `Dance video: ${parts.join(' · ')}`
            : `Dance video from the ${SITE_TITLE}`;
    }

    if (description.length > 200) {
        description = description.substring(0, 197) + '...';
    }

    return {
        title: `${video.danceName} - ${SITE_TITLE}`,
        description,
        image: `https://img.youtube.com/vi/${video.youtubeVideoId}/maxresdefault.jpg`,
        url: `${baseUrl}/video/${video.id}`,
        youtubeVideoId: video.youtubeVideoId
    };
};

const generateVideoPageHTML = (tags: PageTags): string => `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/dancer-favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(tags.title)}</title>

    <!-- Primary Meta Tags -->
    <meta name="title" content="${escapeHtml(tags.title)}" />
    <meta name="description" content="${escapeHtml(tags.description)}" />

    <!-- Open Graph / Facebook / WhatsApp / LinkedIn -->
    <meta property="og:type" content="${tags.youtubeVideoId ? 'video.other' : 'website'}" />
    <meta property="og:url" content="${escapeHtml(tags.url)}" />
    <meta property="og:title" content="${escapeHtml(tags.title)}" />
    <meta property="og:description" content="${escapeHtml(tags.description)}" />
    <meta property="og:image" content="${escapeHtml(tags.image)}" />
    <meta property="og:image:width" content="1280" />
    <meta property="og:image:height" content="720" />
    <meta property="og:site_name" content="${escapeHtml(SITE_TITLE)}" />

    <!-- Twitter -->
    <meta property="twitter:card" content="summary_large_image" />
    <meta property="twitter:url" content="${escapeHtml(tags.url)}" />
    <meta property="twitter:title" content="${escapeHtml(tags.title)}" />
    <meta property="twitter:description" content="${escapeHtml(tags.description)}" />
    <meta property="twitter:image" content="${escapeHtml(tags.image)}" />
${tags.youtubeVideoId ? `
    <!-- Video specific meta -->
    <meta property="og:video" content="https://www.youtube.com/embed/${tags.youtubeVideoId}" />
    <meta property="og:video:type" content="text/html" />
    <meta property="og:video:width" content="1280" />
    <meta property="og:video:height" content="720" />
` : ''}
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
        // Crawlers read the tags above and never reach this; browsers bounce to the SPA.
        (function() {
            sessionStorage.setItem('${PENDING_VIDEO_PATH_KEY}', window.location.pathname);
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

        const tags: PageTags = video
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
