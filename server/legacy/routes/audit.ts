import { Router, Request, Response, NextFunction } from 'express';
import { auditService } from '../services/auditService';
import { requireAdmin } from '../middleware/auth';
import { transformAuditEntry } from '../utils/transformers';

const router = Router();

router.use(requireAdmin);

/**
 * GET /api/audit
 * Get audit log entries with pagination
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const page = parseInt(req.query.page as string);
        const perPage = parseInt(req.query.perPage as string);
        const pageNum = Number.isNaN(page) ? 1 : Math.max(1, page);
        const perPageNum = Number.isNaN(perPage) ? 50 : Math.min(1000, Math.max(1, perPage));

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
