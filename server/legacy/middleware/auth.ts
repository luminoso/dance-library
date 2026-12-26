import type { Request, Response, NextFunction } from 'express';
import admin from 'firebase-admin';
import { db, collections } from '../db/firestore.ts';

/**
 * Firebase ID Token authentication middleware
 * Verifies the Bearer token and checks if user exists in Firestore
 */
export async function authenticateToken(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ code: 'signed_out', message: 'No token provided' });
    }

    const idToken = authHeader.split('Bearer ')[1]!;

    try {
        // Verify Firebase ID token
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        const uid = decodedToken.uid;

        // Fetch user from Firestore
        const userSnapshot = await db.collection(collections.users)
            .where('firebase_uid', '==', uid)
            .limit(1)
            .get();

        if (userSnapshot.empty) {
            // User authenticated with Firebase but not in our DB yet
            // This happens during first login/registration
            // We attach the decoded token so the route handler can create the user
            (req as any).firebaseUser = decodedToken;
            return next();
        }

        const userDoc = userSnapshot.docs[0]!;
        const user = { id: userDoc.id, ...userDoc.data() } as any;

        // Attach user to request
        (req as any).user = user;
        (req as any).firebaseUser = decodedToken;
        next();
    } catch (error) {
        console.error('Authentication error:', error);
        return res.status(401).json({ code: 'signed_out', message: 'Invalid token' });
    }
}

export function requireApproved(req: Request, res: Response, next: NextFunction) {
    const user = (req as any).user;
    if (!user || user.status !== 'approved') {
        return res.status(403).json({ code: 'not_approved', message: 'Permission Denied: Your account is not approved' });
    }
    next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
    const user = (req as any).user;
    if (!user) {
        return res.status(401).json({ code: 'signed_out', message: 'Authentication required' });
    }
    if (user.role !== 'admin') {
        return res.status(403).json({ code: 'not_admin', message: 'Permission Denied: Admin access required' });
    }
    next();
}
