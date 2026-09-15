import { db, collections, generateId, serverTimestamp, paginateQuery, PaginatedResult } from '../db/firestore';

// Audit log type definition
export interface AuditLogEntry {
    id: string;
    timestamp: string;
    user_name: string;
    kind?: string;
    operands?: Record<string, unknown>;
    // Rows written before audit events became data carry English prose here instead.
    action?: string;
}

export class AuditService {
    private collection = db.collection(collections.auditLogs);

    /**
     * Create a new audit log entry
     */
    async log(entry: {
        user_name: string;
        kind: string;
        operands: Record<string, unknown>;
    }): Promise<AuditLogEntry> {
        const id = generateId();
        const timestamp = serverTimestamp();

        const logEntry = {
            id,
            timestamp,
            user_name: entry.user_name,
            kind: entry.kind,
            operands: entry.operands,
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
}

// Export singleton instance
export const auditService = new AuditService();
