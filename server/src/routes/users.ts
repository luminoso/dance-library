import { Router, Request, Response, NextFunction } from 'express';
import { userService } from '../services/userService';
import { auditService } from '../services/auditService';
import { authenticateToken } from '../middleware/auth';
import { transformUser, transformAuditEntry } from '../utils/transformers';

const router = Router();

// All user routes require authentication and admin role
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
 * GET /api/users
 * Get all users with optional status filter
 */
router.get('/', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { status = 'all', page = '1', perPage = '100' } = req.query;

        const pageNum = parseInt(page as string);
        const perPageNum = parseInt(perPage as string);

        const statusFilter = status as 'all' | 'pending' | 'approved' | 'rejected';

        // Get paginated users
        const result = await userService.getPaginated(pageNum, perPageNum, statusFilter);

        // Transform users to camelCase
        const transformedResult = {
            ...result,
            data: result.data.map(transformUser)
        };

        res.json(transformedResult);
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/users/:id/approve
 * Approve a user
 */
router.put('/:id/approve', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;

        // Get user info
        const user = await userService.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user status
        const updatedUser = await userService.updateStatus(id, 'approved');

        // Create audit log
        const action = `Approved user: ${user.name} (${user.email}). Status changed from "${user.status}" to "approved".`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            updatedUser: transformUser(updatedUser),
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/users/:id/reject
 * Reject a user
 */
router.put('/:id/reject', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;

        // Get user info
        const user = await userService.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user status
        const updatedUser = await userService.updateStatus(id, 'rejected');

        // Create audit log
        const action = `Rejected user: ${user.name} (${user.email})`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            updatedUser: transformUser(updatedUser),
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/users/:id/promote
 * Promote a user to admin
 */
router.put('/:id/promote', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;

        // Get user info
        const user = await userService.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user role
        const updatedUser = await userService.updateRole(id, 'admin');

        // Create audit log
        const action = `Promoted user to admin: ${user.name}`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            updatedUser: transformUser(updatedUser),
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/users/:id/demote
 * Demote a user from admin
 */
router.put('/:id/demote', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;

        // Prevent self-demotion
        if (id === adminUser.id) {
            return res.status(400).json({ message: 'You cannot demote yourself' });
        }

        // Get user info
        const user = await userService.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user role
        const updatedUser = await userService.updateRole(id, 'user');

        // Create audit log
        const action = `Demoted user from admin: ${user.name}`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            updatedUser: transformUser(updatedUser),
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/users/:id/access
 * Update user access (allowed classes and event access)
 */
router.put('/:id/access', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { allowedClasses, hasEventAccess } = req.body;
        const adminUser = (req as any).user;

        // Validate allowedClasses is an array
        if (allowedClasses !== undefined && !Array.isArray(allowedClasses)) {
            return res.status(400).json({ message: 'allowedClasses must be an array' });
        }

        // Validate hasEventAccess is a boolean
        if (hasEventAccess !== undefined && typeof hasEventAccess !== 'boolean') {
            return res.status(400).json({ message: 'hasEventAccess must be a boolean' });
        }

        // Get user info
        const user = await userService.findById(id);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user access
        const updatedUser = await userService.updateAccess(id, allowedClasses || [], hasEventAccess || false);

        // Create audit log
        const action = `Updated access for user: ${user.name}. Classes: [${(allowedClasses || []).join(', ')}], Event Access: ${hasEventAccess}`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: JSON.stringify({ allowedClasses, hasEventAccess })
        });

        res.json({
            updatedUser: transformUser(updatedUser),
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/users/rejected
 * Delete all rejected users
 */
router.delete('/rejected', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const adminUser = (req as any).user;

        // Delete all rejected users
        const deletedCount = await userService.deleteAllRejected();

        if (deletedCount === 0) {
            return res.json({
                deletedCount: 0,
                newAuditLogEntry: null
            });
        }

        // Create audit log
        const action = `Deleted ${deletedCount} rejected user(s)`;
        const newAuditLogEntry = await auditService.log({
            user_name: adminUser.name,
            action,
            details: ''
        });

        res.json({
            deletedCount,
            newAuditLogEntry: transformAuditEntry(newAuditLogEntry)
        });
    } catch (error) {
        next(error);
    }
});

export default router;
