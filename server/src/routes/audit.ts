import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All audit routes require authentication and admin role
router.use(authenticateToken);

/**
 * Middleware to check admin role
 */
const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;

    if (!user) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    if (user.role !== 'admin') {
        return res.status(403).json({ message: 'Permission Denied: Admin access required' });
    }

    next();
};

/**
 * GET /api/audit
 * Get audit log entries with pagination
 */
router.get('/', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page = '1', perPage = '50' } = req.query;

        const pageNum = parseInt(page as string);
        const perPageNum = parseInt(perPage as string);
        const offset = (pageNum - 1) * perPageNum;

        const db = getDb();

        // Get total count
        const countResult = await db.get('SELECT COUNT(*) as total FROM audit_log');
        const total = countResult?.total || 0;

        // Get audit log entries
        const logs = await db.all(
            'SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT ? OFFSET ?',
            [perPageNum, offset]
        );

        res.json({
            data: logs,
            total
        });
    } catch (error) {
        next(error);
    }
});

export default router;
