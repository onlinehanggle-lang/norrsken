import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// The app is served from https://<user>.github.io/norrsken/.
// Never change BASE or the manifest id: the installed app's saved data is tied to them.
const BASE = '/norrsken/';

export default defineConfig({
  base: BASE,
  define: {
    __BUILD_ID__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev'),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        id: BASE,
        name: 'Norrsken – learn Swedish',
        short_name: 'Norrsken',
        description: 'Your personal Swedish learning game',
        lang: 'en',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B1026',
        theme_color: '#0B1026',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cacheId: 'norrsken',
        globPatterns: ['**/*.{js,css,html,woff2,png,webmanifest}', 'icons/*.svg', 'content/**/*.{json,svg}'],
        globIgnores: ['art/**'],
        maximumFileSizeToCacheInBytes: 8_000_000,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: /\/art\/[^/]+\.svg$/,
            handler: 'CacheFirst',
            options: { cacheName: 'norrsken-art', expiration: { maxEntries: 6000 } },
          },
        ],
      },
    }),
  ],
  server: { port: 5173, strictPort: false },
});
