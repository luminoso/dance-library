import { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection';

/**
 * Session-based authentication middleware
 * Checks if user has an active session and is approved
 */
export async function authenticateToken(
    req: Request,
    res: Response,
    next: NextFunction
) {
    // Check if session exists and has userId
    const userId = (req.session as any)?.userId;

    if (!userId) {
        return res.status(401).json({ message: 'Not authenticated' });
    }

    try {
        // Fetch user from database
        const db = getDb();
        const user = await db.get(
            'SELECT * FROM users WHERE id = ?',
            [userId]
        );

        if (!user) {
            // User was deleted, clear session
            req.session.destroy(() => { });
            return res.status(401).json({ message: 'User not found' });
        }

        if (user.status !== 'approved') {
            // User status changed (rejected/pending), clear session
            req.session.destroy(() => { });
            return res.status(403).json({
                message: 'Your account is pending approval or has been rejected.'
            });
        }

        // Attach user to request for use in route handlers
        (req as any).user = user;
        next();
    } catch (error) {
        console.error('Authentication error:', error);
        return res.status(500).json({ message: 'Authentication failed' });
    }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
    // This will be enhanced when we add database lookups
    // For now, we'll check this in the route handlers
    next();
}
