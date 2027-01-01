import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';
import { notionDevServer } from './notionDevServer.ts';

export default defineConfig(({ mode }) => ({
  // Everything with these prefixes is readable by anyone who opens the site. Never add a secret's
  // prefix here: keys belong in api/ or in notionDevServer.ts.
  envPrefix: ['VITE_SUPABASE_'],
  plugins: [
    notionDevServer(),
    react(),
    tailwindcss(),
    VitePWA({
      // The Android and Windows apps carry their files and must not keep an older copy of them.
      disable: mode === 'app',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/pwa/*.png'],
      manifest: {
        name: 'LifeOS — Personal Dashboard',
        short_name: 'LifeOS',
        description: 'Personal productivity dashboard for tasks, habits, prayers, projects, and analytics.',
        start_url: '/',
        display: 'standalone',
        background_color: '#F2F4FA',
        theme_color: '#F2F4FA',
        icons: [
          { src: '/icons/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/pwa/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/pwa/maskable-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Inter is the usual font. The others are kept once they have been used, see below.
        globIgnores: [
          '**/images/icons/**', '**/*-greek*', '**/*-vietnamese*', '**/*-cyrillic-ext*',
          ...['outfit', 'plus-jakarta-sans', 'poppins', 'manrope', 'space-grotesk', 'fraunces'].map((font) => `**/${font}-*.woff2`),
        ],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/.*\.woff2$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/images\/icons\/.*\.png$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'app-mock-icons',
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
  build: {
    outDir: mode === 'app' ? 'dist-app' : 'dist',
    rolldownOptions: {
      output: {
        // These rarely change, so an update of LifeOS doesn't download them again.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5180,
    proxy: {
      '/api/notion': {
        target: 'https://api.notion.com/v1',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/notion/, ''),
      },
      '/api/microsoft': {
        target: 'https://graph.microsoft.com/v1.0',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/microsoft/, ''),
      },
    },
  },
}));
