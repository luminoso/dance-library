import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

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
        const offset = (pageNum - 1) * perPageNum;

        const db = getDb();

        let whereClause = '1=1';
        const params: any[] = [];

        if (status !== 'all') {
            whereClause = 'status = ?';
            params.push(status);
        }

        // Get total count
        const countResult = await db.get(
            `SELECT COUNT(*) as total FROM users WHERE ${whereClause}`,
            params
        );
        const total = countResult?.total || 0;

        // Get users
        const users = await db.all(
            `SELECT * FROM users WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [...params, perPageNum, offset]
        );

        res.json({
            data: users,
            total
        });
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
        const db = getDb();

        // Get user info
        const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user status
        await db.run('UPDATE users SET status = ? WHERE id = ?', ['approved', id]);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Approved user: ${user.name} (${user.email}). Status changed from "pending" to "approved".`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        // Get updated user
        const updatedUser = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        res.json({
            updatedUser,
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
 * PUT /api/users/:id/reject
 * Reject a user
 */
router.put('/:id/reject', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;
        const db = getDb();

        // Get user info
        const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user status
        await db.run('UPDATE users SET status = ? WHERE id = ?', ['rejected', id]);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Rejected user: ${user.name} (${user.email})`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        // Get updated user
        const updatedUser = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        res.json({
            updatedUser,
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
 * PUT /api/users/:id/promote
 * Promote a user to admin
 */
router.put('/:id/promote', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const adminUser = (req as any).user;
        const db = getDb();

        // Get user info
        const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user role
        await db.run('UPDATE users SET role = ? WHERE id = ?', ['admin', id]);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Promoted user to admin: ${user.name}`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        // Get updated user
        const updatedUser = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        res.json({
            updatedUser,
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

        const db = getDb();

        // Get user info
        const user = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Update user role
        await db.run('UPDATE users SET role = ? WHERE id = ?', ['user', id]);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Demoted user from admin: ${user.name}`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        // Get updated user
        const updatedUser = await db.get('SELECT * FROM users WHERE id = ?', [id]);

        res.json({
            updatedUser,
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
 * DELETE /api/users/rejected
 * Delete all rejected users
 */
router.delete('/rejected', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const adminUser = (req as any).user;
        const db = getDb();

        // Get all rejected users
        const rejectedUsers = await db.all('SELECT * FROM users WHERE status = ?', ['rejected']);

        if (rejectedUsers.length === 0) {
            return res.json({
                deletedCount: 0,
                newAuditLogEntry: null
            });
        }

        // Delete all rejected users
        await db.run('DELETE FROM users WHERE status = ?', ['rejected']);

        // Create audit log
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `Deleted ${rejectedUsers.length} rejected user(s): ${rejectedUsers.map(u => u.name).join(', ')}`;

        await db.run(
            'INSERT INTO audit_log (id, timestamp, user_name, action) VALUES (?, ?, ?, ?)',
            [auditId, timestamp, adminUser.name, action]
        );

        res.json({
            deletedCount: rejectedUsers.length,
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
