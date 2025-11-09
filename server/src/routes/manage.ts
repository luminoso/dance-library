import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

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

        const db = getDb();

        if (tagType === 'dance') {
            await db.run('UPDATE dance_videos SET dance_name = ? WHERE dance_name = ?', [newName, oldName]);
        } else if (tagType === 'move') {
            await db.run('UPDATE dance_moves SET name = ? WHERE name = ?', [newName, oldName]);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Renamed ${tagType} tag from "${oldName}" to "${newName}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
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

        const db = getDb();

        if (tagType === 'dance') {
            await db.run('UPDATE dance_videos SET dance_name = ? WHERE dance_name = ?', [targetName, sourceName]);
        } else if (tagType === 'move') {
            await db.run('UPDATE dance_moves SET name = ? WHERE name = ?', [targetName, sourceName]);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Merged ${tagType} tag "${sourceName}" into "${targetName}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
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

        const db = getDb();

        if (type === 'dance') {
            // Delete all videos with this dance type
            await db.run('DELETE FROM dance_videos WHERE dance_name = ?', [name]);
        } else if (type === 'move') {
            // Delete all moves with this name
            await db.run('DELETE FROM dance_moves WHERE name = ?', [name]);
        } else {
            return res.status(400).json({ message: 'Invalid tag type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Deleted ${type} tag: "${name}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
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

        const db = getDb();

        if (categoryType === 'class') {
            await db.run('UPDATE dance_videos SET class_level = ? WHERE class_level = ?', [newName, oldName]);
        } else if (categoryType === 'event') {
            await db.run('UPDATE dance_videos SET event = ? WHERE event = ?', [newName, oldName]);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Renamed ${categoryType} category from "${oldName}" to "${newName}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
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

        const db = getDb();

        if (categoryType === 'class') {
            await db.run('UPDATE dance_videos SET class_level = ? WHERE class_level = ?', [targetName, sourceName]);
        } else if (categoryType === 'event') {
            await db.run('UPDATE dance_videos SET event = ? WHERE event = ?', [targetName, sourceName]);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Merged ${categoryType} category "${sourceName}" into "${targetName}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/manage/categories/:type/:name
 * Delete a category (sets to NULL, doesn't delete videos)
 */
router.delete('/categories/:type/:name', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { type, name } = req.params;
        const adminUser = (req as any).user;

        const db = getDb();

        if (type === 'class') {
            await db.run('UPDATE dance_videos SET class_level = NULL WHERE class_level = ?', [name]);
        } else if (type === 'event') {
            await db.run('UPDATE dance_videos SET event = NULL WHERE event = ?', [name]);
        } else {
            return res.status(400).json({ message: 'Invalid category type' });
        }

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Deleted ${type} category: "${name}"`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: adminUser.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
