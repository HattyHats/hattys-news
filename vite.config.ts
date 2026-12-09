import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import RSSParser from 'rss-parser';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FEED_DOMAINS = [
  'cointelegraph.com', 'coindesk.com', 'decrypt.co', 'theblock.co', 'blockworks.co',
  'bitcoinmagazine.com', 'cryptoslate.com', 'dailycoin.com', 'u.today', 'beincrypto.com',
  'ambcrypto.com', 'thedefiant.io', 'cryptobriefing.com', 'bankless.com', 'crypto.news',
  'cryptopotato.com', 'newsbtc.com', 'bitcoin.com', 'techcrunch.com', 'protos.com',
  'bitcoinist.com', 'unchainedcrypto.com', 'news.google.com',
  'bbci.co.uk', 'bbc.co.uk', 'bbc.com', 'dw.com', 'france24.com', 'aljazeera.com',
  'theguardian.com', 'cbc.ca', 'npr.org', 'upi.com', 'un.org', 'abc.net.au',
  'channelnewsasia.com', 'africanews.com', 'rte.ie', 'euronews.com', 'scmp.com',
  'middleeasteye.net', 'mercopress.com', 'thehindu.com', 'cnbc.com', 'politico.com',
  'nasa.gov', 'space.com', 'phys.org', 'sciencedaily.com', 'arstechnica.com',
  'theverge.com', 'reuters.com', 'apnews.com'
];

function isAllowedUrl(inputUrl: string): boolean {
  try {
    const parsed = new URL(inputUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_FEED_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

function apiNewsPlugin() {
  const parser = new RSSParser({
    customFields: {
      item: [
        ['media:content', 'media:content', { keepArray: true }],
        ['media:thumbnail', 'media:thumbnail'],
        ['content:encoded', 'contentEncoded'],
      ],
    },
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': 'https://www.google.com/',
    },
    timeout: 6500,
  });

  return {
    name: 'api-news-server',
    configureServer(server: any) {
      server.middlewares.use('/api/news', async (req: any, res: any) => {
        try {
          const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost:4000'}`);
          const rawUrlsParam = urlObj.searchParams.get('urls');

          if (rawUrlsParam) {
            const parsed = JSON.parse(rawUrlsParam);
            const urlsList = Array.isArray(parsed)
              ? parsed.filter((u: any) => typeof u === 'string' && isAllowedUrl(u)).slice(0, 10)
              : [];
            const results: Record<string, { items: any[] }> = {};
            await Promise.allSettled(
              urlsList.map(async (u: string) => {
                try {
                  const feed = await parser.parseURL(u);
                  results[u] = { items: Array.isArray(feed.items) ? feed.items.slice(0, 22) : [] };
                } catch {
                  results[u] = { items: [] };
                }
              })
            );
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.end(JSON.stringify({ batch: true, results }));
            return;
          }

          const feedUrl = urlObj.searchParams.get('url');

          if (!feedUrl) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'URL is required' }));
            return;
          }

          if (!isAllowedUrl(feedUrl)) {
            res.statusCode = 403;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Target domain not permitted on RSS feed allowlist' }));
            return;
          }

          const feed = await parser.parseURL(feedUrl);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cache-Control', 'public, max-age=120');
          res.end(JSON.stringify(feed));
        } catch (error: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.end(JSON.stringify({ error: 'Failed to fetch feed', details: error?.message || String(error) }));
        }
      });

      // Local dev middleware for /api/community
      const devCommunity = new Map<string, { up: number; down: number }>();
      const sanitizeKey = (raw: string) => String(raw || '').trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 110);

      server.middlewares.use('/api/community', (req: any, res: any) => {
        const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost:4000'}`);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'GET') {
          const type = urlObj.searchParams.get('type');
          if (type === 'call') {
            const mode = urlObj.searchParams.get('mode') === 'world' ? 'world' : 'crypto';
            const day = sanitizeKey(urlObj.searchParams.get('day') || new Date().toISOString().slice(0, 10));
            const tally = devCommunity.get(`call:${mode}:${day}`) || { up: 0, down: 0 };
            const total = tally.up + tally.down;
            const upPct = total > 0 ? Math.round((tally.up / total) * 100) : 50;
            res.end(JSON.stringify({ ok: true, type: 'call', mode, day, ...tally, total, upPct, downPct: 100 - upPct, live: true, persistent: false }));
            return;
          }
          if (type === 'pulse') {
            const ids = (urlObj.searchParams.get('ids') || '').split(',').map(s => s.trim()).filter(Boolean).slice(0, 40);
            const counts: Record<string, { up: number; down: number }> = {};
            for (const id of ids) {
              const t = devCommunity.get(`pulse:${sanitizeKey(id)}`);
              if (t && (t.up > 0 || t.down > 0)) counts[id] = t;
            }
            res.end(JSON.stringify({ ok: true, type: 'pulse', counts, live: true, persistent: false }));
            return;
          }
          res.statusCode = 400;
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        if (req.method === 'POST') {
          let raw = '';
          req.on('data', (c: any) => { raw += c; });
          req.on('end', () => {
            try {
              const body = JSON.parse(raw || '{}');
              if (body.type === 'call') {
                const mode = body.mode === 'world' ? 'world' : 'crypto';
                const day = sanitizeKey(body.day || new Date().toISOString().slice(0, 10));
                const key = `call:${mode}:${day}`;
                const tally = { ...(devCommunity.get(key) || { up: 0, down: 0 }) };
                if (body.direction === 'up') tally.up += 1; else tally.down += 1;
                devCommunity.set(key, tally);
                const total = tally.up + tally.down;
                const upPct = total > 0 ? Math.round((tally.up / total) * 100) : 50;
                res.end(JSON.stringify({ ok: true, type: 'call', mode, day, ...tally, total, upPct, downPct: 100 - upPct, live: true, persistent: false }));
                return;
              }
              if (body.type === 'pulse' && body.articleId) {
                const key = `pulse:${sanitizeKey(body.articleId)}`;
                const tally = { ...(devCommunity.get(key) || { up: 0, down: 0 }) };
                if (body.prevVote === 'up' && tally.up > 0) tally.up -= 1;
                if (body.prevVote === 'down' && tally.down > 0) tally.down -= 1;
                if (body.nextVote === 'up') tally.up += 1;
                if (body.nextVote === 'down') tally.down += 1;
                devCommunity.set(key, tally);
                res.end(JSON.stringify({ ok: true, type: 'pulse', articleId: body.articleId, ...tally, live: true, persistent: false }));
                return;
              }
            } catch {}
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false }));
          });
          return;
        }
      });

      // Local dev middleware for /api/extract
      server.middlewares.use('/api/extract', async (req: any, res: any) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        try {
          const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost:4000'}`);
          const targetUrl = urlObj.searchParams.get('url');
          if (!targetUrl || !isAllowedUrl(targetUrl)) {
            res.statusCode = targetUrl ? 403 : 400;
            res.end(JSON.stringify({ ok: false, error: 'URL missing or not on allowlist' }));
            return;
          }
          const fetchRes = await fetch(targetUrl, {
            redirect: 'follow',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(7000),
          });
          const finalUrl = fetchRes.url || targetUrl;
          if (!isAllowedUrl(finalUrl) || !fetchRes.ok) {
            res.end(JSON.stringify({ ok: false, error: 'Unable to extract article', sourceUrl: finalUrl }));
            return;
          }
          const html = (await fetchRes.text()).slice(0, 650000);
          const sanitized = html
            .replace(/<!--[\s\S]*?-->/g, ' ')
            .replace(/<(script|style|noscript|svg|iframe|nav|header|footer|aside|form|button)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
          const artMatch = sanitized.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
          const scope = (artMatch && artMatch[1].length > 300 ? artMatch[1] : sanitized);
          const pMatches = Array.from(scope.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi))
            .map(m =>
              m[1]
                .replace(/<[^>]+>/g, ' ')
                .replace(/\s*,\s*external\b/gi, '')
                .replace(/\s+\./g, '.')
                .replace(/\s+,/g, ',')
                .replace(/\s+/g, ' ')
                .trim()
            )
            .filter(t => t.length >= 45)
            .slice(0, 16);
          const fullText = pMatches.join('\n\n');
          const wordCount = fullText ? fullText.split(/\s+/).length : 0;
          res.end(JSON.stringify({
            ok: pMatches.length > 0 && wordCount >= 45,
            paragraphs: pMatches,
            fullText,
            wordCount,
            readingMinutes: Math.max(1, Math.round(wordCount / 215)),
            sourceUrl: finalUrl,
          }));
        } catch (err: any) {
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Extract failed' }));
        }
      });
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(), 
      tailwindcss(),
      apiNewsPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ['**/*.{js,css,ico,png,svg,webmanifest}'],
          navigateFallback: null,
          runtimeCaching: [
            {
              // Navigation requests (opening the web app, Chrome app, or website)
              // NetworkFirst without precached index.html ensures online users always get newest deploys immediately!
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkFirst',
              options: {
                cacheName: 'hatty-html-cache-v3',
                networkTimeoutSeconds: 2.5,
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 24 * 60 * 60,
                },
              },
            },
            {
              // Live APIs: Always fetch from network
              urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly',
            },
          ],
          importScripts: ['sw-notifications.js']
        },
        manifest: {
          name: "Hatty's News — Global & Crypto Terminal",
          short_name: "Hatty's News",
          description: "Crypto & Global News Terminal with streaming crypto quotes and delayed market data.",
          theme_color: '#030303',
          background_color: '#030303',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['news', 'finance', 'business'],
          icons: [
            {
              src: '/favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any'
            },
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      port: 4000,
      strictPort: false,
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
