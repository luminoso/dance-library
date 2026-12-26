import { Router, Request, Response, NextFunction } from 'express';
import { userService } from '../services/userService';
import { provesEmail } from '../services/provesEmail';
import { auditService } from '../services/auditService';
import { authenticateToken } from '../middleware/auth';
import { transformUser } from '../utils/transformers';

const router = Router();

/**
 * POST /api/auth/login
 * Handle user login/registration using Firebase ID token
 */
router.post('/login', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const firebaseUser = (req as any).firebaseUser;
        const user = (req as any).user;

        if (user) {
            // User already exists in our DB
            return res.json({
                user: transformUser(user),
                status: user.status
            });
        }

        // User authenticated with Firebase but not in our DB -> Registration
        const { name, email } = req.body; // Name might come from body if not in token

        // Double check if user exists by email to prevent duplicates if firebase_uid mismatch
        // (Optional, but good practice if migrating legacy users)
        const existingUser = await userService.findByEmail(firebaseUser.email);
        if (existingUser) {
            if (!provesEmail(firebaseUser)) {
                return res.status(403).json({ message: 'Sign in with the Google account that owns this email address' });
            }

            // authenticateToken looked this account up by firebase_uid and missed, so the stored uid is stale.
            const linked = await userService.update(existingUser.id, { firebase_uid: firebaseUser.uid });
            return res.json({
                user: transformUser(linked),
                status: linked.status
            });
        }

        // Create new user
        const newUser = await userService.create({
            firebase_uid: firebaseUser.uid,
            name: name || firebaseUser.name || 'Unknown',
            email: firebaseUser.email,
            status: 'pending', // Default to pending
            role: 'user'
        });

        await auditService.log({
            user_name: newUser.name,
            kind: 'newUser',
            operands: { userName: newUser.name, email: newUser.email }
        });

        res.json({
            user: transformUser(newUser),
            status: 'new_pending'
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/auth/logout
 * Handle user logout (creates audit log entry and destroys session)
 */
router.post('/logout', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = (req as any).user;

        if (!user) {
            return res.status(401).json({ message: 'Not authenticated' });
        }

        await auditService.log({
            user_name: user.name,
            kind: 'loggedOut',
            operands: { userName: user.name }
        });

        // No server-side session to destroy with stateless JWT
        // Client handles token removal

        res.json({ success: true });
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

        res.json({ user: transformUser(user) });
    } catch (error) {
        next(error);
    }
});

export default router;
