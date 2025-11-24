import { db, collections, generateId, serverTimestamp, paginateQuery, PaginatedResult } from '../db/firestore';

// Audit log type definition
export interface AuditLogEntry {
    id: string;
    timestamp: string;
    user_name: string;
    action: string;
    details: string;
}

export class AuditService {
    private collection = db.collection(collections.auditLogs);

    /**
     * Create a new audit log entry
     */
    async log(entry: {
        user_name: string;
        action: string;
        details: string;
    }): Promise<AuditLogEntry> {
        const id = generateId();
        const timestamp = serverTimestamp();

        const logEntry = {
            id,
            timestamp,
            user_name: entry.user_name,
            action: entry.action,
            details: entry.details,
        };

        await this.collection.doc(id).set(logEntry);

        return {
            ...logEntry,
            timestamp: new Date().toISOString(),
        };
    }

    /**
     * Get paginated audit logs
     */
    async getPaginated(page: number, perPage: number): Promise<PaginatedResult<AuditLogEntry>> {
        const query = this.collection.orderBy('timestamp', 'desc');
        return paginateQuery<AuditLogEntry>(query, { page, perPage });
    }

    /**
     * Get all audit logs (for admin purposes)
     */
    async getAll(): Promise<AuditLogEntry[]> {
        const snapshot = await this.collection
            .orderBy('timestamp', 'desc')
            .get();

        return snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        } as AuditLogEntry));
    }

    /**
     * Delete old audit logs (optional - for cleanup)
     */
    async deleteOlderThan(days: number): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const snapshot = await this.collection
            .where('timestamp', '<', cutoffDate)
            .get();

        if (snapshot.empty) return 0;

        const batch = db.batch();
        snapshot.docs.forEach(doc => {
            batch.delete(doc.ref);
        });

        await batch.commit();
        return snapshot.size;
    }
}

// Export singleton instance
export const auditService = new AuditService();
