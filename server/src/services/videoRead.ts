import { videoService } from './videoService';
import { canView, isPublic, Viewer } from './visibility';
import { transformVideo, WireVideo } from '../utils/transformers';

/** An anonymous Viewer is a link-preview crawler and reads Public videos only (ADR-0004). */
export async function readVideo(viewer: Viewer | null | undefined, id: string): Promise<WireVideo | null> {
    const video = await videoService.getById(id);
    if (!video) return null;

    const visible = viewer ? canView(viewer, video) : isPublic(video);
    return visible ? transformVideo(video) : null;
}
