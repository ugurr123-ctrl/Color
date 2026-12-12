import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Colorlune — Color Your Calm',
          short_name: 'Colorlune',
          description:
            'Color your calm. A cozy, mobile-first coloring sanctuary featuring Classic Color, Pixel Color, Art Color, Living Art, My World, and soothing ambient audio.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait-primary',
          theme_color: '#FAF6EF',
          background_color: '#FAF6EF',
          categories: ['entertainment', 'games', 'lifestyle'],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'colorlune-v1',
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          // Precache essential app shell + starter artworks across all 4 modes
          // + Cozy Village starter world + starter ambient audio tracks.
          globPatterns: [
            '**/*.{js,css,html,ico,svg,woff,woff2}',
            'pwa-*.png',
            'apple-touch-icon.png',
            'assets/*cozy_village*.jpg',
            'classic-packs/classic-cozy-sunlit-bakery-*.json',
            'classic-packs/thumbs/classic-cozy-sunlit-bakery.png',
            'classic-packs/classic-animal-sleepy-fox-*.json',
            'classic-packs/thumbs/classic-animal-sleepy-fox.png',
            'art-packs/art-wc-cottage-garden-*.json',
            'art-packs/thumbs/art-wc-cottage-garden.png',
            'art-packs/art-ps-lavender-sunset-*.json',
            'art-packs/thumbs/art-ps-lavender-sunset.png',
            'living-packs/living-cozy-rainy-window-*.json',
            'living-packs/thumbs/living-cozy-rainy-window.png',
            'world-packs/cozy-village/**/*.{json,png}',
            'audio/ambient/gentle-rain.mp3',
            'audio/ambient/fireplace.mp3',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /\/(billing|purchase|purchases|receipt|receipts|subscription|subscriptions|entitlement|entitlements|checkout|payment|admob|consent)\b/i,
          ],
          runtimeCaching: [
            // SECURITY: Never cache sensitive billing, store receipt, subscription, or ad/consent requests
            {
              urlPattern:
                /\/(billing|purchase|purchases|receipt|receipts|subscription|subscriptions|entitlement|entitlements|checkout|payment|admob|consent)\b|play\.googleapis\.com|buy\.itunes\.apple\.com|sandbox\.itunes\.apple\.com|googleads\.g\.doubleclick\.net|pagead2\.googlesyndication\.com/i,
              handler: 'NetworkOnly',
            },
            // Google Fonts stylesheets
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'colorlune-google-fonts-css-v1',
                expiration: {
                  maxEntries: 12,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
              },
            },
            // Google Fonts binaries
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-google-fonts-v1',
                expiration: {
                  maxEntries: 24,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // My World downloadable packages & thumbnails (unified with worldPackageLoader Cache API)
            {
              urlPattern: ({url}) => url.pathname.startsWith('/world-packs/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-world-packs-v1',
                expiration: {
                  maxEntries: 320,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Classic Color downloadable packs
            {
              urlPattern: ({url}) => url.pathname.startsWith('/classic-packs/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-classic-packs-v1',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Art Color downloadable packs
            {
              urlPattern: ({url}) => url.pathname.startsWith('/art-packs/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-art-packs-v1',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Living Art downloadable packs
            {
              urlPattern: ({url}) => url.pathname.startsWith('/living-packs/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-living-packs-v1',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Offline ambient audio tracks (supports HTTP range requests for seamless HTMLAudio looping)
            {
              urlPattern: ({url}) => url.pathname.startsWith('/audio/ambient/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'colorlune-relaxation-audio-v1',
                rangeRequests: true,
                expiration: {
                  maxEntries: 32,
                  maxAgeSeconds: 60 * 60 * 24 * 180,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            // Bundled artwork & diorama images
            {
              urlPattern: ({url}) =>
                url.pathname.startsWith('/assets/') ||
                url.pathname.startsWith('/src/assets/images/'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'colorlune-media-v1',
                expiration: {
                  maxEntries: 180,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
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
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
