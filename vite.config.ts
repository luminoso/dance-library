import path from 'path';
import { createRequire } from 'node:module';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const { version } = createRequire(import.meta.url)('./package.json');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const siteUrl = (env.VITE_SITE_URL || '').replace(/\/$/, '');
  const ogImage = siteUrl + (env.VITE_OG_IMAGE || '/og-default.png');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), tailwindcss(), {
      name: 'link-preview-tags',
      // Without a site URL the url tags are dropped, since crawlers reject a relative og:url.
      transformIndexHtml: (html: string) => html
        .replace(/^.*%SITE_URL%.*\n/gm, (line) => (siteUrl ? line.replace('%SITE_URL%', siteUrl) : ''))
        .replaceAll('%OG_IMAGE%', ogImage),
    }],
    define: {
      __APP_VERSION__: JSON.stringify(version),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
