import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAdmin } from '../middleware/auth.ts';
import { videoService } from '../services/videoService.ts';
import { auditService } from '../services/auditService.ts';

const router = Router();

router.use(requireAdmin);

/**
 * PUT /api/manage/tags/rename
 * Rename a tag (dance or move). A move takes an optional dance and then changes only that dance's videos.
 */
router.put('/tags/rename', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tagType, oldName, newName, dance } = req.body;
        const adminUser = (req as any).user;

        if (!tagType || !oldName || !newName) {
            return res.status(400).json({ code: 'invalid', message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (tagType === 'dance') {
            affectedCount = await videoService.renameTag('dance', oldName, newName);
        } else if (tagType === 'move') {
            affectedCount = await videoService.renameTag('move', oldName, newName, dance);
        } else {
            return res.status(400).json({ code: 'invalid', message: 'Invalid tag type' });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'renamedTag',
            operands: { tagType, oldName, newName, affectedCount, affectedUnit: tagType === 'dance' ? 'videos' : 'moves', ...(tagType === 'move' && dance && { dance }) }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/manage/tags/merge
 * Merge one tag into another. A move takes an optional dance, as in rename.
 */
router.post('/tags/merge', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tagType, sourceName, targetName, dance } = req.body;
        const adminUser = (req as any).user;

        if (!tagType || !sourceName || !targetName) {
            return res.status(400).json({ code: 'invalid', message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (tagType === 'dance') {
            affectedCount = await videoService.renameTag('dance', sourceName, targetName);
        } else if (tagType === 'move') {
            affectedCount = await videoService.renameTag('move', sourceName, targetName, dance);
        } else {
            return res.status(400).json({ code: 'invalid', message: 'Invalid tag type' });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'mergedTag',
            operands: { tagType, sourceName, targetName, affectedCount, affectedUnit: tagType === 'dance' ? 'videos' : 'moves', ...(tagType === 'move' && dance && { dance }) }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/manage/tags/:type/:name
 * Delete a tag. A move takes an optional ?dance=, as in rename.
 */
router.delete('/tags/:type/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const type = req.params.type!, name = req.params.name!;
        const dance = req.query.dance as string | undefined;
        const adminUser = (req as any).user;

        let affectedCount = 0;

        if (type === 'dance') {
            affectedCount = await videoService.deleteTag('dance', name);
        } else if (type === 'move') {
            affectedCount = await videoService.deleteTag('move', name, dance);
        } else {
            return res.status(400).json({ code: 'invalid', message: 'Invalid tag type' });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'deletedTag',
            operands: { tagType: type, tagName: name, affectedCount, affectedUnit: type === 'dance' ? 'videos' : 'moves', ...(type === 'move' && dance && { dance }) }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/manage/categories/rename
 * Rename a category (class or event)
 */
router.put('/categories/rename', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { categoryType, oldName, newName } = req.body;
        const adminUser = (req as any).user;

        if (!categoryType || !oldName || !newName) {
            return res.status(400).json({ code: 'invalid', message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (categoryType === 'class') {
            affectedCount = await videoService.renameCategory('class', oldName, newName);
        } else if (categoryType === 'event') {
            affectedCount = await videoService.renameCategory('event', oldName, newName);
        } else {
            return res.status(400).json({ code: 'invalid', message: 'Invalid category type' });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'renamedCategory',
            operands: { categoryType, oldName, newName, affectedCount, affectedUnit: 'videos' }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/manage/categories/merge
 * Merge one category into another
 */
router.post('/categories/merge', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { categoryType, sourceName, targetName } = req.body;
        const adminUser = (req as any).user;

        if (!categoryType || !sourceName || !targetName) {
            return res.status(400).json({ code: 'invalid', message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (categoryType === 'class') {
            affectedCount = await videoService.renameCategory('class', sourceName, targetName);
        } else if (categoryType === 'event') {
            affectedCount = await videoService.renameCategory('event', sourceName, targetName);
        } else {
            return res.status(400).json({ code: 'invalid', message: 'Invalid category type' });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'mergedCategory',
            operands: { categoryType, sourceName, targetName, affectedCount, affectedUnit: 'videos' }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/manage/categories/:type/:name
 * Delete a category (sets to empty string, doesn't delete videos). Answers 409 with the number of videos
 * that would become public, unless ?makePublic=true.
 */
router.delete('/categories/:type/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const type = req.params.type!, name = req.params.name!;
        const adminUser = (req as any).user;

        if (type !== 'class' && type !== 'event') {
            return res.status(400).json({ code: 'invalid', message: 'Invalid category type' });
        }

        const makePublic = req.query.makePublic === 'true';
        const { affectedCount, becomesPublic } = await videoService.deleteCategory(type, name, makePublic);

        if (becomesPublic > 0 && !makePublic) {
            return res.status(409).json({ code: 'would_publish', message: 'Deleting this category would make videos public', becomesPublic });
        }

        await auditService.log({
            user_name: adminUser.name,
            kind: 'deletedCategory',
            operands: { categoryType: type, tagName: name, affectedCount, affectedUnit: 'videos' }
        });

        res.json({ affectedCount });
    } catch (error) {
        next(error);
    }
});

export default router;
