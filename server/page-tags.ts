import type { Video } from '../shared/types.ts';
import { DEFAULT_CLIENT_URL } from './legacy/constants.ts';

export const SITE_TITLE = 'Dance Move Library';
export const SITE_DESCRIPTION = "The dance school's video library. Class and event recordings, searchable by dance and move, with every move timestamped.";

// src/legacy/App.tsx declares the same key and consumes it after the bounce below (ADR-0001).
const PENDING_VIDEO_PATH_KEY = 'pendingVideoPath';

export const escapeHtml = (text: string): string =>
    text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');

export const requestBaseUrl = (protocol: string | string[], host: string | string[] | undefined): string =>
    host ? `${protocol}://${host}` : (process.env.CLIENT_URL || DEFAULT_CLIENT_URL).replace(/\/$/, '');

export const describeVideo = (video: Video, baseUrl: string) => {
    const description = video.description || `Dance video from the ${SITE_TITLE}`;

    return {
        title: `${video.title || video.danceName} - ${SITE_TITLE}`,
        description: description.length > 200 ? description.substring(0, 197) + '...' : description,
        image: `https://img.youtube.com/vi/${video.youtubeVideoId}/maxresdefault.jpg`,
        url: `${baseUrl}/video/${video.id}`,
        youtubeVideoId: video.youtubeVideoId
    };
};

// The head script bounces before the body parses, and crawlers read the tags without rendering.
export const generateVideoPageHTML = (tags: {
    title: string;
    description: string;
    image: string;
    url: string;
    youtubeVideoId?: string;
}): string => `<!DOCTYPE html>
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
    <meta property="og:video" content="https://www.youtube.com/embed/${escapeHtml(tags.youtubeVideoId)}" />
    <meta property="og:video:type" content="text/html" />
    <meta property="og:video:width" content="1280" />
    <meta property="og:video:height" content="720" />
` : ''}
    <script>
        (function() {
            sessionStorage.setItem('${PENDING_VIDEO_PATH_KEY}', window.location.pathname);
            window.location.replace('/');
        })();
    </script>
</head>
<body></body>
</html>`;
