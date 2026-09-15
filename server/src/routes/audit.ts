import { Router, Request, Response, NextFunction } from 'express';
import { auditService } from '../services/auditService';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import { transformAuditEntry } from '../utils/transformers';

const router = Router();

// All audit routes require authentication and admin role
router.use(authenticateToken, requireAdmin);

/**
 * GET /api/audit
 * Get audit log entries with pagination
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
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
