import { Router, Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * POST /api/auth/login
 * Handle user login/registration
 */
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { firebaseUid, name, email } = req.body;

        if (!firebaseUid || !name || !email) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        const db = getDb();

        // Check if user exists
        const existingUser = await db.get(
            'SELECT * FROM users WHERE firebase_uid = ?',
            [firebaseUid]
        );

        if (existingUser) {
            // User exists - check their status
            if (existingUser.status === 'approved') {
                return res.json({
                    user: existingUser,
                    status: 'approved'
                });
            } else if (existingUser.status === 'rejected') {
                return res.json({
                    user: null,
                    status: 'rejected'
                });
            } else {
                return res.json({
                    user: null,
                    status: 'pending'
                });
            }
        }

        // Create new user with pending status
        const userId = `u${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const createdAt = new Date().toISOString();

        await db.run(
            `INSERT INTO users (id, firebase_uid, name, email, status, role, created_at)
             VALUES (?, ?, ?, ?, 'pending', 'user', ?)`,
            [userId, firebaseUid, name, email, createdAt]
        );

        // Create audit log entry
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `New user registration: ${name} (${email})`;

        await db.run(
            `INSERT INTO audit_log (id, timestamp, user_name, action)
             VALUES (?, ?, ?, ?)`,
            [auditId, timestamp, name, action]
        );

        const newAuditLogEntry = {
            id: auditId,
            timestamp,
            userName: name,
            action
        };

        res.json({
            user: null,
            status: 'new_pending',
            newAuditLogEntry
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/auth/logout
 * Handle user logout (creates audit log entry)
 */
router.post('/logout', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (!user) {
            return res.status(401).json({ message: 'Not authenticated' });
        }

        const db = getDb();

        // Create audit log entry
        const auditId = `a${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        const action = `User logged out.`;

        await db.run(
            `INSERT INTO audit_log (id, timestamp, user_name, action)
             VALUES (?, ?, ?, ?)`,
            [auditId, timestamp, user.name, action]
        );

        res.json({
            newAuditLogEntry: {
                id: auditId,
                timestamp,
                userName: user.name,
                action
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/auth/me
 * Get current user info
 */
router.get('/me', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (!user) {
            return res.status(401).json({ message: 'Not authenticated' });
        }

        res.json({ user });
    } catch (error) {
        next(error);
    }
});

export default router;
