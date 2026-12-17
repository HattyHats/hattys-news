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
  'theverge.com', 'reuters.com', 'apnews.com',
  'dlnews.com', 'coingape.com', 'afp.com', 'pbs.org', 'kyivindependent.com',
  'thenationalnews.com', 'timesofisrael.com', 'nhk.or.jp', 'japantimes.co.jp',
  'koreaherald.com', 'allafrica.com', 'dailymaverick.co.za', 'batimes.com.ar',
  'earthquake.usgs.gov'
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
            const results: Record<string, { items: any[]; stale?: boolean; fetchedAt?: number }> = {};
            await Promise.allSettled(
              urlsList.map(async (u: string) => {
                try {
                  const feed = await parser.parseURL(u);
                  results[u] = { fetchedAt: Date.now(), items: Array.isArray(feed.items) ? feed.items.slice(0, 22) : [] };
                } catch {
                  results[u] = { items: [], stale: true };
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
          res.setHeader('X-Feed-Fetched-At', String(Date.now()));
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

      // Local dev middleware for /api/market
      const DEV_MARKET_SPECS = {
        crypto: [
          { key: 'BTC', name: 'Bitcoin', quote: 'BTC-USD', digits: 2, thousands: true },
          { key: 'ETH', name: 'Ethereum', quote: 'ETH-USD', digits: 2, thousands: true },
          { key: 'SOL', name: 'Solana', quote: 'SOL-USD', digits: 2 },
          { key: 'XRP', name: 'XRP', quote: 'XRP-USD', digits: 4 },
          { key: 'DOGE', name: 'Dogecoin', quote: 'DOGE-USD', digits: 4 },
          { key: 'BNB', name: 'BNB', quote: 'BNB-USD', digits: 2 },
          { key: 'ADA', name: 'Cardano', quote: 'ADA-USD', digits: 4 },
          { key: 'AVAX', name: 'Avalanche', quote: 'AVAX-USD', digits: 2 },
          { key: 'LINK', name: 'Chainlink', quote: 'LINK-USD', digits: 2 },
          { key: 'NEAR', name: 'NEAR Protocol', quote: 'NEAR-USD', digits: 2 },
        ],
        commodities: [
          { key: 'OIL_CRUDE', quote: 'CL=F', digits: 2 },
          { key: 'OIL_BRENT', quote: 'BZ=F', digits: 2 },
          { key: 'GOLD', quote: 'GC=F', digits: 2, thousands: true },
          { key: 'SILVER', quote: 'SI=F', digits: 2 },
          { key: 'NAT_GAS', quote: 'NG=F', digits: 3 },
          { key: 'COPPER', quote: 'HG=F', digits: 3 },
          { key: 'URANIUM', quote: 'URA', digits: 2 },
        ],
        stocks: [
          { key: 'SPY', label: 'S&P 500', quote: 'SPY' },
          { key: 'QQQ', label: 'NASDAQ 100', quote: 'QQQ' },
          { key: 'DIA', label: 'DOW JONES', quote: 'DIA' },
          { key: 'IWM', label: 'RUSSELL 2000', quote: 'IWM' },
          { key: 'EWU', label: 'FTSE 100', quote: 'EWU' },
          { key: 'EWG', label: 'DAX 40', quote: 'EWG' },
          { key: 'FEZ', label: 'EURO STOXX 50', quote: 'FEZ' },
          { key: 'EWJ', label: 'NIKKEI 225', quote: 'EWJ' },
          { key: 'NVDA', label: 'NVIDIA', quote: 'NVDA' },
          { key: 'AAPL', label: 'APPLE', quote: 'AAPL' },
          { key: 'MSFT', label: 'MICROSOFT', quote: 'MSFT' },
          { key: 'AMZN', label: 'AMAZON', quote: 'AMZN' },
          { key: 'GOOGL', label: 'ALPHABET', quote: 'GOOGL' },
          { key: 'TSLA', label: 'TESLA', quote: 'TSLA' },
          { key: 'META', label: 'META', quote: 'META' },
        ],
      };
      const DEV_CG_IDS: Record<string, string> = {
        'BTC-USD': 'bitcoin', 'ETH-USD': 'ethereum', 'SOL-USD': 'solana', 'XRP-USD': 'ripple',
        'DOGE-USD': 'dogecoin', 'BNB-USD': 'binancecoin', 'ADA-USD': 'cardano',
        'AVAX-USD': 'avalanche-2', 'LINK-USD': 'chainlink', 'NEAR-USD': 'near',
      };
      const DEV_MARKET_SYMBOLS = Array.from(new Set([
        ...DEV_MARKET_SPECS.crypto, ...DEV_MARKET_SPECS.commodities, ...DEV_MARKET_SPECS.stocks,
      ].map(s => s.quote)));
      let devMarketCache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
      let devLastGoodMarket: { data: any; timestamp: number } = { data: null, timestamp: 0 };

      server.middlewares.use('/api/market', async (req: any, res: any) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        try {
          const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost:4000'}`);
          const isBypass = urlObj.searchParams.get('nocache') === '1' || !!urlObj.searchParams.get('_t');
          const now = Date.now();
          if (!isBypass && devMarketCache.data && now - devMarketCache.timestamp < 30000) {
            res.end(JSON.stringify(devMarketCache.data));
            return;
          }
          const results: Record<string, { price: number; change?: number }> = {};
          await Promise.all(
            DEV_MARKET_SYMBOLS.map(async (sym) => {
              for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
                try {
                  const r = await fetch(
                    `https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`,
                    { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }, signal: AbortSignal.timeout(4000) }
                  );
                  if (!r.ok) continue;
                  const json: any = await r.json();
                  const meta = json.chart?.result?.[0]?.meta;
                  if (meta && typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0) {
                    const price = meta.regularMarketPrice;
                    const prev = [meta.chartPreviousClose, meta.previousClose].find(value => typeof value === 'number' && Number.isFinite(value) && value > 0);
                    results[sym] = { price, change: prev ? ((price - prev) / prev) * 100 : undefined };
                    break;
                  }
                } catch {}
              }
            })
          );
          const missingCrypto = DEV_MARKET_SPECS.crypto.filter(c => !results[c.quote] && DEV_CG_IDS[c.quote]);
          if (missingCrypto.length > 0) {
            try {
              const ids = missingCrypto.map(c => DEV_CG_IDS[c.quote]).join(',');
              const cgRes = await fetch(
                `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`,
                { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }, signal: AbortSignal.timeout(4000) }
              );
              if (cgRes.ok) {
                const cg: any = await cgRes.json();
                for (const spec of missingCrypto) {
                  const entry = cg?.[DEV_CG_IDS[spec.quote]];
                  if (entry && typeof entry.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0) {
                    results[spec.quote] = {
                      price: entry.usd,
                      change: typeof entry.usd_24h_change === 'number' && Number.isFinite(entry.usd_24h_change) ? entry.usd_24h_change : undefined,
                    };
                  }
                }
              }
            } catch {}
          }
          const missing: string[] = [];
          let okCount = 0;
          const buildGroup = (specs: any[]) => {
            const out: Record<string, any> = {};
            for (const spec of specs) {
              const q = results[spec.quote];
              if (!q || !Number.isFinite(q.price) || q.price <= 0) {
                missing.push(spec.quote);
                continue;
              }
              okCount += 1;
              const digits = spec.digits ?? 2;
              out[spec.key] = {
                symbol: spec.label ?? spec.key,
                ...(spec.name ? { name: spec.name } : {}),
                price: q.price,
                ...(typeof q.change === 'number' && Number.isFinite(q.change) ? { change24h: Number(q.change.toFixed(2)) } : {}),
                formatted: spec.thousands
                  ? `$${q.price.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
                  : `$${q.price.toFixed(digits)}`,
              };
            }
            return out;
          };
          const crypto = buildGroup(DEV_MARKET_SPECS.crypto);
          const commodities = buildGroup(DEV_MARKET_SPECS.commodities);
          const stocks = buildGroup(DEV_MARKET_SPECS.stocks);
          const payload = { asOf: new Date().toISOString(), delayed: true, okCount, missing, crypto, commodities, stocks };
          const fetchedAt = Date.now();
          let responsePayload: any = payload;
          if (okCount > 0) {
            devLastGoodMarket = { data: payload, timestamp: fetchedAt };
            devMarketCache = { data: payload, timestamp: fetchedAt };
          } else if (devLastGoodMarket.data && fetchedAt - devLastGoodMarket.timestamp < 15 * 60 * 1000) {
            responsePayload = { ...devLastGoodMarket.data, stale: true };
            devMarketCache = { data: responsePayload, timestamp: fetchedAt };
          } else {
            devMarketCache = { data: payload, timestamp: fetchedAt };
          }
          res.end(JSON.stringify(responsePayload));
        } catch (err: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err?.message || 'Failed to fetch market data' }));
        }
      });
    }
  };
}

export default defineConfig(() => {
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime';
            if (/node_modules\/(motion|motion-dom|motion-utils|framer-motion)\//.test(id)) return 'motion';
          }
        }
      }
    },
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
          globPatterns: ['**/*.{html,js,css,ico,png,svg,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [/^\/(?:index\.html)?(?:\?|$)/],
          runtimeCaching: [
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
      host: '127.0.0.1',
      port: 5173,
      strictPort: false,
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
