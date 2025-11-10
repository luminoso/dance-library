import { getDb } from './connection';

async function migrate() {
    const db = getDb();

    try {
        // Check if details column exists
        const tableInfo = await db.all('PRAGMA table_info(audit_log)');
        const hasDetailsColumn = tableInfo.some((col: any) => col.name === 'details');

        if (!hasDetailsColumn) {
            console.log('Adding details column to audit_log table...');
            await db.run('ALTER TABLE audit_log ADD COLUMN details TEXT');
            console.log('Migration completed successfully!');
        } else {
            console.log('Details column already exists, skipping migration.');
        }
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

migrate();
