import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/** Social networks only accept absolute picture addresses, so they are filled in when the address is known. */
const shareTags = (site: string) => ({
  name: 'share-tags',
  transformIndexHtml: (html: string) =>
    site
      ? html
          .replace('content="./preview.png"', `content="${site}/preview.png"`)
          .replace('<meta property="og:type"', `<meta property="og:url" content="${site}/" />\n    <meta property="og:type"`)
      : html,
});

export default defineConfig(({ mode }) => ({
  // Relative URLs, so the build works at a domain root and under a GitHub Pages project path.
  base: './',
  plugins: [react(), shareTags((loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL ?? '').replace(/\/$/, ''))],
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
}));
