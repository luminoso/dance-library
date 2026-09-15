import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import session from 'express-session';
import { initializeFirestore } from './db/firestore';
import { errorHandler } from './middleware/errorHandler';
import { SESSION_DURATION_DAYS, SESSION_SECRET_DEFAULT, DEFAULT_PORT, DEFAULT_CLIENT_URL } from './constants';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || DEFAULT_PORT;

// Middleware
app.use(cors({
    origin: process.env.CLIENT_URL || DEFAULT_CLIENT_URL,
    credentials: true
}));
app.use(express.json());

// Session configuration
// For Cloud Run, we use in-memory sessions (stateless)
// For Render or local with persistent storage, we could use SQLite
// In production Cloud Run, consider using Firestore or Redis for sessions
app.use(session({
    secret: process.env.SESSION_SECRET || SESSION_SECRET_DEFAULT,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,  // Prevents JavaScript access (XSS protection)
        secure: process.env.NODE_ENV === 'production', // HTTPS only in production
        sameSite: 'lax', // CSRF protection
        maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000 // Convert days to milliseconds
    }
}));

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

// API routes
app.use('/api/auth', authRouter);
app.use('/api/videos', videosRouter);
app.use('/api/users', usersRouter);
app.use('/api/audit', auditRouter);
app.use('/api/manage', manageRouter);

// Page routes (for dynamic OG meta tags)
app.use('/video', pagesRouter);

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
