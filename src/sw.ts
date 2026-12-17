/// <reference lib="webworker" />

import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute, PrecacheFallbackPlugin } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkOnly } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

self.importScripts('/sw-notifications.js');
self.skipWaiting();
clientsClaim();

const isAppPage = (url: URL) =>
  url.origin === self.location.origin && (url.pathname === '/' || url.pathname === '/index.html');

// Register before the precache route: when online, visitors need the current
// deployment's HTML, not the copy in whichever worker opened the tab.
registerRoute(
  ({ request, url }) => request.mode === 'navigate' && isAppPage(url),
  new NetworkOnly({
    fetchOptions: { cache: 'no-store' },
    networkTimeoutSeconds: 4,
    plugins: [
      {
        fetchDidSucceed: async ({ response }) => {
          if (response.status >= 500) throw new Error('Site temporarily unavailable');
          return response;
        },
      },
      new PrecacheFallbackPlugin({ fallbackURL: '/index.html' }),
    ],
  }),
);
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
  new NetworkOnly(),
);
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// One-time bridge for old, cache-first installations. Their existing HTML
// has no update listener, so refresh a visible legacy tab once on migration.
// New installations and later updates do not interrupt open articles.
const migrationCache = 'hatty-news-navigation-migration-v1';
const migrationKey = new URL('__hatty_news_navigation_migration__', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(migrationCache);
    if (!await cache.match(migrationKey)) {
      await cache.put(migrationKey, new Response(self.registration.active ? 'legacy' : 'ready'));
    }
  })().catch(() => { /* The network-first route still works without the bridge. */ }));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(migrationCache);
    if (await (await cache.match(migrationKey))?.text() !== 'legacy') return;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    await cache.put(migrationKey, new Response('ready'));
    for (const client of windows) {
      if (client.visibilityState !== 'visible' || !isAppPage(new URL(client.url))) continue;
      // A navigation may wait for this worker's activation; don't await it here.
      void client.navigate(client.url).catch(() => { /* It may have closed. */ });
    }
  })().catch(() => { /* The next online navigation uses fresh HTML anyway. */ }));
});
