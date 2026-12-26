import express from 'express';
import cors from 'cors';
import { initializeFirestore } from './db/firestore.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { DEFAULT_PORT, DEFAULT_CLIENT_URL } from './constants.ts';

const app = express();
const PORT = process.env.PORT || DEFAULT_PORT;

// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL || DEFAULT_CLIENT_URL,
    credentials: true
}));
app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// Import routes
import configRouter from './routes/config.ts';
import authRouter from './routes/auth.ts';
import videosRouter from './routes/videos.ts';
import usersRouter from './routes/users.ts';
import auditRouter from './routes/audit.ts';
import manageRouter from './routes/manage.ts';
import pagesRouter from './routes/pages.ts';
import { authenticateToken, requireApproved } from './middleware/auth.ts';

app.use('/api/config', configRouter);

// API routes. Only /api/auth is reachable before approval, so pending users can read their own status.
app.use('/api/auth', authRouter);
app.use('/api/videos', authenticateToken, requireApproved, videosRouter);
app.use('/api/users', authenticateToken, requireApproved, usersRouter);
app.use('/api/audit', authenticateToken, requireApproved, auditRouter);
app.use('/api/manage', authenticateToken, requireApproved, manageRouter);

// Page routes (for dynamic OG meta tags)
app.use('/video', pagesRouter);

// Hosting sends a script or stylesheet it does not have here, and nothing may cache the miss under that address.
app.use('/assets', (_req, res) => {
    res.status(404).set('Cache-Control', 'no-store').json({ code: 'not_found', message: 'Not found' });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Initialize Firestore and start server
async function startServer() {
    try {
        await initializeFirestore();

        app.listen(PORT, () => {
            console.log(`✅ Server running on port ${PORT}`);
            console.log(`📊 Firestore initialized`);
            console.log(`🔗 API available at http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer();
