import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function createBuildId(): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T.Z]/g, '')
    .slice(0, 14);
  const shortHash = crypto.randomBytes(4).toString('hex');
  return `${stamp}-${shortHash}`;
}

export default defineConfig(() => {
  const appBuildId =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 10)
      ? `${process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 10)}-${createBuildId()}`
      : createBuildId();
  const appBuiltAt = new Date().toISOString();
  const versionPayload = JSON.stringify({
    buildId: appBuildId,
    builtAt: appBuiltAt,
  });

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(appBuildId),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'utamago-app-version-manifest',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const reqUrl = (req.url || '').split('?')[0];
            if (reqUrl !== '/version.json') {
              next();
              return;
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.end(versionPayload);
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(
              path.join(distDir, 'version.json'),
              versionPayload,
              'utf8',
            );
          }
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'UtamaGo! · Belajar JLPT',
          short_name: 'UtamaGo!',
          description:
            'Ruang belajar JLPT N5–N1 gratis berisi kartu hafalan Anki, Kanji, Kosakata, Bunpou, bacaan berita, dan Try Out.',
          theme_color: '#fafaf8',
          background_color: '#fafaf8',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          lang: 'id',
          categories: ['education'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // Keep precache ultra-tiny (NO index.html, NO 4MB JS precache) so new SW
          // activates in <100ms and never traps browsers on stale HTML.
          globPatterns: [],
          globIgnores: ['**/version.json', '**/index.html'],
          navigateFallback: null,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/version\.json$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'utamago-pages',
                networkTimeoutSeconds: 3,
                fetchOptions: {
                  cache: 'no-store',
                },
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24,
                },
                cacheableResponse: {
                  statuses: [200],
                },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:js|css|woff|woff2)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'utamago-static-assets',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/assets\/.*\.(?:png|jpg|jpeg|webp|gif|svg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'utamago-media-assets',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/data\/.*\.json$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'utamago-study-data',
                networkTimeoutSeconds: 3,
                fetchOptions: {
                  cache: 'no-store',
                },
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Appends a unique build stamp + self-upgrade activate hook directly into dist/sw.js
      // so EVERY GitHub/Vercel deploy forces Chrome to detect a new SW, purge legacy caches,
      // and automatically refresh already-open/stuck tabs without manual cache clearing.
      {
        name: 'utamago-sw-self-updater',
        apply: 'build',
        closeBundle: {
          order: 'post',
          handler(error?: Error): void {
            if (error) return;
            const swPath = path.resolve(import.meta.dirname, 'dist', 'sw.js');
            if (!fs.existsSync(swPath)) return;
            const currentSw = fs.readFileSync(swPath, 'utf8');
            if (currentSw.includes('UTAMAGO_SW_BUILD_ID')) return;

            const autoUpgradeSnippet = `
;(function () {
  const UTAMAGO_SW_BUILD_ID = ${JSON.stringify(appBuildId)};
  const BUILD_MARKER_CACHE = 'utamago-sw-build-' + UTAMAGO_SW_BUILD_ID;

  self.addEventListener('message', function (event) {
    if (event && event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  self.addEventListener('activate', function (event) {
    event.waitUntil((async function () {
      try {
        const names = await caches.keys();
        const previousBuildMarkers = names.filter(function (n) {
          return n.startsWith('utamago-sw-build-') && n !== BUILD_MARKER_CACHE;
        });

        let hadLegacyHtmlPrecache = false;
        for (const name of names) {
          if (name.startsWith('workbox-precache')) {
            const cache = await caches.open(name);
            const requests = await cache.keys();
            for (const req of requests) {
              if (/\\/index\\.html(\\?|$)/i.test(req.url)) {
                hadLegacyHtmlPrecache = true;
                await cache.delete(req);
              }
            }
          }
        }

        const isUpgrade = hadLegacyHtmlPrecache || previousBuildMarkers.length > 0;

        // Purge stale page/data/old build marker caches automatically on SW activation
        await Promise.all(
          names
            .filter(function (n) {
              return (
                n === 'utamago-pages' ||
                n === 'utamago-study-data' ||
                (n.startsWith('utamago-sw-build-') && n !== BUILD_MARKER_CACHE)
              );
            })
            .map(function (n) {
              return caches.delete(n);
            }),
        );

        await caches.open(BUILD_MARKER_CACHE);
        await self.clients.claim();

        if (!isUpgrade) return;

        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });

        await Promise.all(
          windowClients.map(function (client) {
            try {
              client.postMessage({
                type: 'UTAMAGO_SW_UPDATED',
                buildId: UTAMAGO_SW_BUILD_ID,
              });
            } catch (_) {}

            // Automatically refresh legacy tabs (which lacked a controllerchange/message listener)
            // without requiring the user to clear browser cache manually.
            if (hadLegacyHtmlPrecache && typeof client.navigate === 'function') {
              return client.navigate(client.url).catch(function () {});
            }
            return Promise.resolve();
          }),
        );
      } catch (_) {}
    })());
  });
})();
`;
            fs.writeFileSync(swPath, `${currentSw}\n${autoUpgradeSnippet}`, 'utf8');
          },
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      sourcemap: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 40,
              },
              {
                name: 'vendor-firebase',
                test: /node_modules[\\/](firebase|@firebase)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-motion',
                test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-charts',
                test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-icons',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      ws: process.env.DISABLE_HMR === 'true' ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
