// Must precede ../src/db/firestore, which reads FIREBASE_PROJECT_ID at import time.
import 'dotenv/config';
import { db, collections } from '../src/db/firestore';
import { fetchYoutubeTitle } from '../src/services/youtubeTitle';

/** One-time migration: stores the YouTube title on every Video saved before titles were read. */
async function backfill(): Promise<number> {
    // Firestore cannot query for a missing field, so the whole collection is read and filtered here.
    const snapshot = await db.collection(collections.videos).get();
    const untitled = snapshot.docs.filter(doc => !doc.get('youtube_title'));

    let updated = 0;
    let skipped = 0;
    let failed = 0;

    for (const doc of untitled) {
        const videoId: string = doc.get('youtube_video_id') || '';
        try {
            const youtubeTitle = await fetchYoutubeTitle(videoId);
            if (!youtubeTitle) {
                skipped++;
                console.log(`skipped ${doc.id} (${videoId}): YouTube gave no title`);
                continue;
            }
            await doc.ref.update({ youtube_title: youtubeTitle });
            updated++;
            console.log(`updated ${doc.id} (${videoId}): ${youtubeTitle}`);
        } catch (error) {
            failed++;
            console.error(`failed ${doc.id} (${videoId}):`, error);
        }
    }

    console.log(`${untitled.length} videos without a title: ${updated} updated, ${skipped} skipped, ${failed} failed`);
    return failed;
}

async function main(): Promise<void> {
    let failed = 1;
    try {
        failed = await backfill();
    } catch (error) {
        console.error(error);
    } finally {
        await db.terminate();
    }
    process.exit(failed ? 1 : 0);
}

main();
