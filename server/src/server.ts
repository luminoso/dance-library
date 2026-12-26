// Must precede ./db/firestore, which reads FIREBASE_PROJECT_ID at import time.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initializeFirestore } from './db/firestore';
import { errorHandler } from './middleware/errorHandler';
import { DEFAULT_PORT, DEFAULT_CLIENT_URL } from './constants';

const app = express();
const PORT = process.env.PORT || DEFAULT_PORT;

// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL || DEFAULT_CLIENT_URL,
    credentials: true
}));
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
});

// Import routes
import authRouter from './routes/auth';
import videosRouter from './routes/videos';
import usersRouter from './routes/users';
import auditRouter from './routes/audit';
import manageRouter from './routes/manage';
import pagesRouter from './routes/pages';
import { authenticateToken, requireApproved } from './middleware/auth';

// API routes. Only /api/auth is reachable before approval, so pending users can read their own status.
app.use('/api/auth', authRouter);
app.use('/api/videos', authenticateToken, requireApproved, videosRouter);
app.use('/api/users', authenticateToken, requireApproved, usersRouter);
app.use('/api/audit', authenticateToken, requireApproved, auditRouter);
app.use('/api/manage', authenticateToken, requireApproved, manageRouter);

// Page routes (for dynamic OG meta tags)
app.use('/video', pagesRouter);

// Hosting sends a script or stylesheet it does not have here, and nothing may cache the miss under that address.
app.use('/assets', (req, res) => {
    res.status(404).set('Cache-Control', 'no-store').json({ message: 'Not found' });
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
