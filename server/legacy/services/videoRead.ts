import { videoService } from './videoService.ts';
import { canRead, type Viewer } from '../../visibility.ts';
import { transformVideo } from '../../transformers.ts';
import type { Video } from '../../../shared/types.ts';

export async function readVideo(viewer: Viewer | null | undefined, id: string): Promise<Video | null> {
    const video = (await videoService.getAll()).find(v => v.id === id);
    if (!video) return null;

    return canRead(viewer, video) ? transformVideo(video) : null;
}
