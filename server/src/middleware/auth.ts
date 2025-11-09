import { Request, Response, NextFunction } from 'express';
import admin from 'firebase-admin';
import { getDb } from '../db/connection';

// Check if Firebase credentials are configured
const isFirebaseConfigured = !!(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
);

// Initialize Firebase Admin only if credentials are available
if (isFirebaseConfigured && !admin.apps.length) {
    try {
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId: process.env.FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
            }),
        });
        console.log('✅ Firebase Admin initialized successfully');
    } catch (error) {
        console.error('❌ Firebase Admin initialization error:', error);
    }
} else {
    console.log('⚠️  Firebase not configured - running in development mode without authentication');
}

// Extend Express Request type to include user info
declare global {
    namespace Express {
        interface Request {
            firebaseUser?: admin.auth.DecodedIdToken;
        }
    }
}

export async function authenticateToken(
    req: Request,
    res: Response,
    next: NextFunction
) {
    // If Firebase is not configured, skip authentication for development
    if (!isFirebaseConfigured) {
        // In development mode without Firebase, attach a mock user from the database
        const db = getDb();
        const mockUser = await db.get(
            "SELECT * FROM users WHERE email = 'admin@example.com' AND status = 'approved' LIMIT 1"
        );

        if (mockUser) {
            (req as any).user = mockUser;
        }
        return next();
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.split('Bearer ')[1];

    if (!token) {
        return res.status(401).json({ message: 'No authentication token provided' });
    }

    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.firebaseUser = decodedToken;

        // Fetch user from database based on Firebase UID
        const db = getDb();
        const user = await db.get(
            'SELECT * FROM users WHERE firebase_uid = ?',
            [decodedToken.uid]
        );

        if (user) {
            (req as any).user = user;
        }

        next();
    } catch (error) {
        console.error('Token verification error:', error);
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
    // This will be enhanced when we add database lookups
    // For now, we'll check this in the route handlers
    next();
}
