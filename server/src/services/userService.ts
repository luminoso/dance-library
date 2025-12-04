import { db, collections, generateId, serverTimestamp, paginateQuery, PaginatedResult } from '../db/firestore';

// User type definition for Firestore
export interface User {
    id: string;
    firebase_uid: string;
    name: string;
    email: string;
    status: 'pending' | 'approved' | 'rejected';
    role: 'user' | 'admin';
    allowed_classes?: string[];
    has_event_access?: boolean;
    created_at: string;
    updated_at: string;
}

export class UserService {
    private collection = db.collection(collections.users);

    /**
     * Find user by Firebase UID
     */
    async findByFirebaseUid(firebaseUid: string): Promise<User | null> {
        const snapshot = await this.collection
            .where('firebase_uid', '==', firebaseUid)
            .limit(1)
            .get();

        if (snapshot.empty) return null;

        const doc = snapshot.docs[0];
        return { id: doc.id, ...doc.data() } as User;
    }

    /**
     * Find user by email
     */
    async findByEmail(email: string): Promise<User | null> {
        const snapshot = await this.collection
            .where('email', '==', email)
            .limit(1)
            .get();

        if (snapshot.empty) return null;

        const doc = snapshot.docs[0];
        return { id: doc.id, ...doc.data() } as User;
    }

    /**
     * Find user by ID
     */
    async findById(userId: string): Promise<User | null> {
        const doc = await this.collection.doc(userId).get();

        if (!doc.exists) return null;

        return { id: doc.id, ...doc.data() } as User;
    }

    /**
     * Create a new user
     */
    async create(userData: {
        firebase_uid: string;
        name: string;
        email: string;
        status?: 'pending' | 'approved' | 'rejected';
        role?: 'user' | 'admin';
        allowed_classes?: string[];
        has_event_access?: boolean;
    }): Promise<User> {
        const id = generateId();
        const now = serverTimestamp();

        const user: Partial<User> = {
            id,
            firebase_uid: userData.firebase_uid,
            name: userData.name,
            email: userData.email,
            status: userData.status || 'pending',
            role: userData.role || 'user',
            allowed_classes: userData.allowed_classes || [],
            has_event_access: userData.has_event_access || false,
            created_at: now as any,
            updated_at: now as any,
        };

        await this.collection.doc(id).set(user);

        return { ...user, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as User;
    }

    /**
     * Update user
     */
    async update(userId: string, updates: Partial<User>): Promise<User> {
        const userRef = this.collection.doc(userId);

        await userRef.update({
            ...updates,
            updated_at: serverTimestamp(),
        });

        const updated = await userRef.get();
        return { id: updated.id, ...updated.data() } as User;
    }

    /**
     * Update user status
     */
    async updateStatus(userId: string, status: 'pending' | 'approved' | 'rejected'): Promise<User> {
        return this.update(userId, { status });
    }

    /**
     * Update user role
     */
    async updateRole(userId: string, role: 'user' | 'admin'): Promise<User> {
        return this.update(userId, { role });
    }

    /**
     * Update user access
     */
    async updateAccess(userId: string, allowedClasses: string[], hasEventAccess: boolean): Promise<User> {
        return this.update(userId, {
            allowed_classes: allowedClasses,
            has_event_access: hasEventAccess
        });
    }

    /**
     * Delete user
     */
    async delete(userId: string): Promise<void> {
        await this.collection.doc(userId).delete();
    }

    /**
     * Get paginated users with optional status filter
     */
    async getPaginated(
        page: number,
        perPage: number,
        statusFilter: 'all' | 'pending' | 'approved' | 'rejected' = 'all'
    ): Promise<PaginatedResult<User>> {
        let query = this.collection.orderBy('created_at', 'desc') as FirebaseFirestore.Query;

        if (statusFilter !== 'all') {
            query = query.where('status', '==', statusFilter);
        }

        return paginateQuery<User>(query, { page, perPage });
    }

    /**
     * Delete all rejected users
     */
    async deleteAllRejected(): Promise<number> {
        const snapshot = await this.collection
            .where('status', '==', 'rejected')
            .get();

        if (snapshot.empty) return 0;

        const batch = db.batch();
        snapshot.docs.forEach(doc => {
            batch.delete(doc.ref);
        });

        await batch.commit();
        return snapshot.size;
    }

    /**
     * Get all users (for admin purposes)
     */
    async getAll(): Promise<User[]> {
        const snapshot = await this.collection.get();
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    }
}

// Export singleton instance
export const userService = new UserService();
