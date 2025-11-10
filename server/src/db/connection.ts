import sqlite3 from 'sqlite3';
import { readFileSync } from 'fs';
import { join } from 'path';
import { promisify } from 'util';
import { DB_FILE_NAME } from '../constants';

// Use Render persistent disk path in production, local path in development
const DB_PATH = process.env.NODE_ENV === 'production'
    ? `/opt/render/project/src/server/${DB_FILE_NAME}`
    : join(process.cwd(), DB_FILE_NAME);

// Use verbose mode in development
const sqlite = process.env.NODE_ENV === 'development'
    ? sqlite3.verbose()
    : sqlite3;

export const db = new sqlite.Database(DB_PATH);

// Promisify database methods for async/await usage
export const dbRun = (sql: string, params?: any[]): Promise<any> => {
    return new Promise((resolve, reject) => {
        if (params) {
            db.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve(this);
            });
        } else {
            db.run(sql, function (err) {
                if (err) reject(err);
                else resolve(this);
            });
        }
    });
};

export const dbGet = (sql: string, params?: any[]): Promise<any> => {
    return new Promise((resolve, reject) => {
        if (params) {
            db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        } else {
            db.get(sql, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        }
    });
};

export const dbAll = (sql: string, params?: any[]): Promise<any[]> => {
    return new Promise((resolve, reject) => {
        if (params) {
            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        } else {
            db.all(sql, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        }
    });
};

export const dbExec = promisify(db.exec.bind(db));

// Export a function to get the promisified database interface
export function getDb() {
    return {
        run: dbRun,
        get: dbGet,
        all: dbAll,
        exec: dbExec
    };
}

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

// Initialize database schema
export async function initializeDatabase() {
    const schema = readFileSync(join(process.cwd(), 'src', 'db', 'schema.sql'), 'utf-8');
    await dbExec(schema);
    console.log('Database initialized successfully');
}

// Helper function to generate UUIDs (simple version)
export function generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Graceful shutdown
process.on('exit', () => db.close());
process.on('SIGHUP', () => process.exit(128 + 1));
process.on('SIGINT', () => process.exit(128 + 2));
process.on('SIGTERM', () => process.exit(128 + 15));
