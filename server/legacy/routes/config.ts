import { Router } from 'express';
import pkg from '../../../package.json' with { type: 'json' };
import type { AppConfig } from '../../../shared/types.ts';

const router = Router();
const env = process.env;

/**
 * GET /api/config
 * What the website needs before anyone signs in
 */
router.get('/', (_req, res) => {
    const emulator = env.FIREBASE_AUTH_EMULATOR_HOST;
    const config: AppConfig = {
        version: pkg.version,
        firebase: {
            apiKey: env.FIREBASE_API_KEY || '',
            authDomain: env.FIREBASE_AUTH_DOMAIN || '',
            projectId: env.FIREBASE_PROJECT_ID || '',
            appId: env.FIREBASE_APP_ID || '',
        },
        contactEmail: env.CONTACT_EMAIL || '',
        authEmulator: emulator ? env.AUTH_EMULATOR_PUBLIC_URL || `http://${emulator}` : '',
    };
    res.set('Cache-Control', 'no-store').json(config);
});

export default router;
