import { Router, Request, Response, NextFunction } from 'express';
import { auditService } from '../services/auditService';
import { authenticateToken } from '../middleware/auth';
import { transformAuditEntry } from '../utils/transformers';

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

        // Get paginated audit logs
        const result = await auditService.getPaginated(pageNum, perPageNum);

        // Transform field names to camelCase for frontend compatibility
        const transformedResult = {
            ...result,
            data: result.data.map(transformAuditEntry)
        };

        res.json(transformedResult);
    } catch (error) {
        next(error);
    }
});

export default router;
