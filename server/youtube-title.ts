const OEMBED_URL = 'https://www.youtube.com/oembed';

/** A changed video always gets a fresh title; an unchanged one only when none is stored. */
export function needsTitle(existing: { youtube_video_id: string; youtube_title?: string }, youtubeVideoId: string): boolean {
    return youtubeVideoId !== existing.youtube_video_id || !existing.youtube_title;
}

/** The video's YouTube title, or '' when YouTube does not give one (private videos answer 401). */
export async function fetchYoutubeTitle(videoId: string): Promise<string> {
    const params = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${videoId}`, format: 'json' });
    try {
        const response = await fetch(`${OEMBED_URL}?${params}`, { signal: AbortSignal.timeout(3000) });
        if (!response.ok) {
            console.debug(`[youtubeTitle] ${videoId}: HTTP ${response.status}`);
            return '';
        }
        const { title } = (await response.json()) as { title?: unknown };
        if (typeof title === 'string' && title.trim()) return title.trim();
        console.debug(`[youtubeTitle] ${videoId}: no title in the response`);
    } catch (error) {
        console.debug(`[youtubeTitle] ${videoId}:`, error);
    }
    return '';
}
