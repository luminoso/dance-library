/// <reference types="vite/client" />

/** Injected by the `define` block in vite.config.ts from the root package.json version. */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
    readonly VITE_API_URL?: string;
    readonly VITE_CONTACT_EMAIL?: string;
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly MODE: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
