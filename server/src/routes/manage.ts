import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken } from '../middleware/auth';
import { videoService } from '../services/videoService';
import { auditService } from '../services/auditService';

const router = Router();

// All management routes require authentication and admin role
router.use(authenticateToken);

/**
 * Middleware to check admin role
 */
const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (user.role !== 'admin') {
        return res.status(403).json({ message: 'Permission Denied: Admin access required' });
    }
    next();
};

router.use(requireAdmin);

/**
 * PUT /api/manage/tags/rename
 * Rename a tag (dance or move)
 */
router.put('/tags/rename', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tagType, oldName, newName } = req.body;
        const adminUser = (req as any).user;

        if (!tagType || !oldName || !newName) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (tagType === 'dance') {
            affectedCount = await videoService.renameTag('dance', oldName, newName);
        } else if (tagType === 'move') {
            affectedCount = await videoService.renameTag('move', oldName, newName);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const action = `Renamed ${tagType} tag from "${oldName}" to "${newName}" (affected ${affectedCount} ${tagType === 'dance' ? 'video(s)' : 'move instance(s)'}).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/manage/tags/merge
 * Merge one tag into another
 */
router.post('/tags/merge', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tagType, sourceName, targetName } = req.body;
        const adminUser = (req as any).user;

        if (!tagType || !sourceName || !targetName) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (tagType === 'dance') {
            affectedCount = await videoService.renameTag('dance', sourceName, targetName);
        } else if (tagType === 'move') {
            affectedCount = await videoService.renameTag('move', sourceName, targetName);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const action = `Merged ${tagType} tag "${sourceName}" into "${targetName}" (affected ${affectedCount} ${tagType === 'dance' ? 'video(s)' : 'move instance(s)'}).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/manage/tags/:type/:name
 * Delete a tag
 */
router.delete('/tags/:type/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { type, name } = req.params;
        const adminUser = (req as any).user;

        let affectedCount = 0;

        if (type === 'dance') {
            affectedCount = await videoService.deleteTag('dance', name);
        } else if (type === 'move') {
            affectedCount = await videoService.deleteTag('move', name);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const action = `Deleted ${type} tag: "${name}" (deleted ${affectedCount} ${type === 'dance' ? 'video(s)' : 'move instance(s)'}).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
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
            return res.status(400).json({ message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (categoryType === 'class') {
            affectedCount = await videoService.renameCategory('class', oldName, newName);
        } else if (categoryType === 'event') {
            affectedCount = await videoService.renameCategory('event', oldName, newName);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const action = `Renamed ${categoryType} category from "${oldName}" to "${newName}" (affected ${affectedCount} video(s)).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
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
            return res.status(400).json({ message: 'Missing required fields' });
        }

        let affectedCount = 0;

        if (categoryType === 'class') {
            affectedCount = await videoService.renameCategory('class', sourceName, targetName);
        } else if (categoryType === 'event') {
            affectedCount = await videoService.renameCategory('event', sourceName, targetName);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const action = `Merged ${categoryType} category "${sourceName}" into "${targetName}" (affected ${affectedCount} video(s)).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/manage/categories/:type/:name
 * Delete a category (sets to empty string, doesn't delete videos)
 */
router.delete('/categories/:type/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { type, name } = req.params;
        const adminUser = (req as any).user;

        let affectedCount = 0;

        if (type === 'class') {
            affectedCount = await videoService.deleteCategory('class', name);
        } else if (type === 'event') {
            affectedCount = await videoService.deleteCategory('event', name);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const action = `Deleted ${type} category: "${name}" (removed from ${affectedCount} video(s)).`;

        const auditEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            newAuditLogEntry: {
                id: auditEntry.id,
                timestamp: auditEntry.timestamp,
                userName: auditEntry.user_name,
                action: auditEntry.action
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
