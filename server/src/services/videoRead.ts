import { videoService } from './videoService';
import { canRead, Viewer } from './visibility';
import { transformVideo, WireVideo } from '../utils/transformers';

export async function readVideo(viewer: Viewer | null | undefined, id: string): Promise<WireVideo | null> {
    const video = (await videoService.getAll()).find(v => v.id === id);
    if (!video) return null;

    return canRead(viewer, video) ? transformVideo(video) : null;
}
