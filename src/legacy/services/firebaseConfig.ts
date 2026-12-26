import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import type { AppConfig } from '@shared/types';

export const appConfig: AppConfig = await fetch('/api/config').then(response => response.json());

const app = initializeApp(appConfig.firebase);
export const auth = getAuth(app);
if (appConfig.authEmulator) connectAuthEmulator(auth, appConfig.authEmulator);
export default app;
