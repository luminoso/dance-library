import admin from 'firebase-admin';
import { Firestore } from 'firebase-admin/firestore';

// Until 0.9.0 is done this code runs on emulators only. Without this, a missing setting would reach the real project.
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Set FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST, or use npm run dev:demo');
}

// No credential: the SDK uses Application Default Credentials (the Cloud Run service account,
// or `gcloud auth application-default login` locally). Verifying ID tokens needs only the project ID.
if (!admin.apps.length) {
    admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
}

// Get Firestore instance
export const db: Firestore = admin.firestore();

// Collection references
export const collections = {
    users: 'users',
    videos: 'videos',
    auditLogs: 'audit_logs',
} as const;

// Helper function to generate ID
export function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Helper to convert Firestore timestamp to ISO string
export function timestampToDate(timestamp: any): string {
    if (!timestamp) return new Date().toISOString();
    if (timestamp.toDate) return timestamp.toDate().toISOString();
    if (timestamp instanceof Date) return timestamp.toISOString();
    return new Date(timestamp).toISOString();
}

// Helper to create server timestamp
export function serverTimestamp() {
    return admin.firestore.FieldValue.serverTimestamp();
}

// Pagination helper
export interface PaginationOptions {
    page: number;
    perPage: number;
}

export interface PaginatedResult<T> {
    data: T[];
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
}

export async function paginateQuery<T>(
    query: FirebaseFirestore.Query,
    options: PaginationOptions
): Promise<PaginatedResult<T>> {
    const { page, perPage } = options;

    // Get total count
    const countSnapshot = await query.count().get();
    const total = countSnapshot.data().count;

    // Get paginated data
    const offset = (page - 1) * perPage;
    const snapshot = await query.offset(offset).limit(perPage).get();

    const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    })) as T[];

    return {
        data,
        total,
        page,
        perPage,
        totalPages: Math.ceil(total / perPage)
    };
}

// Batch write helper
export function getBatch() {
    return db.batch();
}

// Transaction helper
export async function runTransaction<T>(
    updateFunction: (transaction: FirebaseFirestore.Transaction) => Promise<T>
): Promise<T> {
    return db.runTransaction(updateFunction);
}

// Initialize Firestore (for consistency with old connection.ts)
export async function initializeFirestore() {
    try {
        // Test connection
        await db.collection(collections.users).limit(1).get();
        console.log('✅ Firestore initialized successfully');
    } catch (error) {
        console.error('❌ Failed to initialize Firestore:', error);
        throw error;
    }
}
