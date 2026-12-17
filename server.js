import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 4000;
const distPath = path.join(__dirname, "dist");

// Explicit domain allowlist to prevent Server-Side Request Forgery (SSRF)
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

function isAllowedUrl(inputUrl) {
  try {
    const parsed = new URL(inputUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_FEED_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

// Zero-dependency XML RSS/Atom Parser
function parseXmlFeed(xmlText) {
  const items = [];
  const itemRegex = /<(?:item|entry)[\s>]([\s\S]*?)<\/(?:item|entry)>/gi;
  let match;

  function decodeEntities(val) {
    return val
      .replace(/&#x([0-9a-f]+);/gi, (m, hex) => {
        const code = parseInt(hex, 16);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
      })
      .replace(/&#(\d+);/g, (m, dec) => {
        const code = parseInt(dec, 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
      })
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&rsquo;/gi, '’')
      .replace(/&lsquo;/gi, '‘')
      .replace(/&rdquo;/gi, '”')
      .replace(/&ldquo;/gi, '“')
      .replace(/&mdash;/gi, '—')
      .replace(/&ndash;/gi, '–')
      .replace(/&hellip;/gi, '…')
      .replace(/&nbsp;/gi, ' ');
  }

  function getTag(block, tag) {
    const r = new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const m = block.match(r);
    if (!m) return '';
    let val = m[1].trim();
    val = val.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').trim();
    return decodeEntities(val);
  }

  function getAttr(block, tag, attr) {
    const r = new RegExp(`<${tag}[^>]*\\s+${attr}=["']([^"']+)["'][^>]*\\/?>`, 'i');
    const m = block.match(r);
    return m ? decodeEntities(m[1]) : '';
  }

  while ((match = itemRegex.exec(xmlText)) !== null) {
    const block = match[1];
    const title = getTag(block, 'title');
    let link = getTag(block, 'link');
    if (!link) {
      link = getAttr(block, 'link', 'href');
    }

    const pubDate = getTag(block, 'pubDate') || getTag(block, 'published') || getTag(block, 'updated') || getTag(block, 'dc:date');
    const description = getTag(block, 'description') || getTag(block, 'summary');
    const contentEncoded = getTag(block, 'content:encoded') || getTag(block, 'content');

    const contentSnippet = decodeEntities(description || contentEncoded)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const enclosureUrl = getAttr(block, 'enclosure', 'url');
    const mediaContentMatches = [];
    const mediaTagRegex = /<media:content\b([^>]*)\/?>/gi;
    let mediaMatch;
    while ((mediaMatch = mediaTagRegex.exec(block)) !== null) {
      const attrs = mediaMatch[1];
      const urlM = attrs.match(/\burl=["']([^"']+)["']/i);
      if (urlM && urlM[1]) {
        const widthM = attrs.match(/\bwidth=["'](\d+)["']/i);
        mediaContentMatches.push({
          $: {
            url: decodeEntities(urlM[1]),
            ...(widthM ? { width: widthM[1] } : {})
          }
        });
      }
    }
    const mediaThumbnailUrl = getAttr(block, 'media:thumbnail', 'url');

    const parsedDate = pubDate ? new Date(pubDate) : null;
    const isoDate = parsedDate && !isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : undefined;

    const item = {
      title,
      link,
      pubDate,
      isoDate,
      contentSnippet: contentSnippet.slice(0, 300),
      description,
      content: contentEncoded || description,
      contentEncoded,
    };

    if (enclosureUrl) {
      item.enclosure = { url: enclosureUrl };
    }
    if (mediaContentMatches.length > 0) {
      item['media:content'] = mediaContentMatches;
    }
    if (mediaThumbnailUrl) {
      item['media:thumbnail'] = { $: { url: mediaThumbnailUrl } };
    }

    items.push(item);
  }

  return { items };
}

// MIME types for static assets
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

// Cache for market quotes (30-second TTL)
let marketCache = { data: null, timestamp: 0 };
// In-memory cache for RSS feeds (3-minute TTL)
const newsFeedCache = new Map();
// In-memory cache for /api/extract clean-reader articles (15-minute TTL)
const localExtractCache = new Map();
// In-memory live community crowd vote store for /api/community
const localCommunityStore = new Map();

function decodeHtmlLocal(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function extractCleanArticleLocal(html, finalUrl) {
  const cleanNoise = (s) => String(s || '').replace(/\s*,\s*external\b/gi, '').replace(/\s+\./g, '.').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  const stripHtml = (s) => cleanNoise(decodeHtmlLocal(s.replace(/<[^>]+>/g, ' ')));
  const boilerplate = [
    /^(subscribe|sign up|log in|login|register|advertisement|sponsored|read more|related:|share this|follow us|download the app|get the app|cookie|privacy policy|terms of service|all rights reserved|copyright ©)/i,
    /\b(sign up for our newsletter|subscribe to our newsletter|enter your email|manage your cookies|accept all cookies|javascript is disabled|enable javascript)\b/i,
    /^(photo:|image:|credit:|source:|getty images|reuters\/|ap photo)/i,
  ];
  const isJunk = (t) => t.length < 38 || t.split(/\s+/).length < 7 || boilerplate.some(re => re.test(t));

  const getMeta = (key) => {
    const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m =
      html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
      html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${esc}["']`, 'i'));
    return m && m[1] ? decodeHtmlLocal(m[1]).trim() : '';
  };

  let ldBody = '';
  let ldAuthor = '';
  let ldImage = '';
  let ldHeadline = '';
  let ldPublished = '';

  const inspectLd = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(inspectLd); return; }
    if (Array.isArray(node['@graph'])) node['@graph'].forEach(inspectLd);
    const typeVal = Array.isArray(node['@type']) ? node['@type'].join(' ') : String(node['@type'] || '');
    if (!/article|news|report|blogposting/i.test(typeVal) && typeof node.articleBody !== 'string') return;
    if (typeof node.articleBody === 'string' && node.articleBody.length > ldBody.length) {
      ldBody = decodeHtmlLocal(node.articleBody).trim();
    }
    if (!ldHeadline && typeof node.headline === 'string') ldHeadline = decodeHtmlLocal(node.headline).trim();
    if (!ldPublished && typeof node.datePublished === 'string') ldPublished = node.datePublished.trim();
    if (!ldAuthor && node.author) {
      if (typeof node.author === 'string') ldAuthor = node.author.trim();
      else if (Array.isArray(node.author)) {
        const names = node.author.map(a => (typeof a === 'string' ? a : a?.name)).filter(n => typeof n === 'string' && n.trim());
        if (names.length > 0) ldAuthor = names.slice(0, 3).join(', ');
      } else if (typeof node.author.name === 'string') ldAuthor = node.author.name.trim();
    }
    if (!ldImage && node.image) {
      if (typeof node.image === 'string') ldImage = node.image.trim();
      else if (Array.isArray(node.image)) ldImage = typeof node.image[0] === 'string' ? node.image[0] : (node.image[0]?.url || '');
      else if (typeof node.image.url === 'string') ldImage = node.image.url.trim();
    }
  };

  const ldRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch;
  while ((ldMatch = ldRe.exec(html)) !== null) {
    try { inspectLd(JSON.parse(ldMatch[1].trim())); } catch {}
  }

  let paragraphs = [];
  if (ldBody.length >= 320) {
    const explicit = ldBody.replace(/\r\n/g, '\n').split(/\n{2,}/).map(p => p.replace(/\s+/g, ' ').trim()).filter(p => !isJunk(p));
    if (explicit.length >= 2) {
      paragraphs = explicit.slice(0, 18);
    } else {
      const sentences = ldBody.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/).map(s => s.trim()).filter(Boolean);
      let buf = [];
      let chars = 0;
      for (const s of sentences) {
        buf.push(s);
        chars += s.length;
        if (buf.length >= 3 || chars >= 320) {
          paragraphs.push(buf.join(' '));
          buf = [];
          chars = 0;
          if (paragraphs.length >= 16) break;
        }
      }
      if (buf.length > 0 && paragraphs.length < 16) paragraphs.push(buf.join(' '));
    }
  }

  if (paragraphs.length < 2) {
    const sanitized = html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|iframe|nav|header|footer|aside|form|button|figure|figcaption)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
    const artMatch = sanitized.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const mainMatch = sanitized.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const scope = (artMatch && artMatch[1].length > 300 ? artMatch[1] : '') || (mainMatch && mainMatch[1].length > 300 ? mainMatch[1] : '') || sanitized;
    const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    const seen = new Set();
    const domParas = [];
    let pm;
    while ((pm = pRe.exec(scope)) !== null) {
      const txt = stripHtml(pm[1]);
      if (isJunk(txt)) continue;
      const key = txt.toLowerCase().slice(0, 60);
      if (seen.has(key)) continue;
      seen.add(key);
      domParas.push(txt);
      if (domParas.length >= 18) break;
    }
    if (domParas.join(' ').length > paragraphs.join(' ').length) {
      paragraphs = domParas;
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = ldHeadline || getMeta('og:title') || getMeta('twitter:title') || (titleMatch ? stripHtml(titleMatch[1]) : '');
  const byline = (ldAuthor || getMeta('author') || getMeta('article:author') || '').slice(0, 120);
  let image = getMeta('og:image') || getMeta('twitter:image') || ldImage || '';
  if (image.startsWith('http://')) image = image.replace(/^http:\/\//i, 'https://');
  const publishedAt = ldPublished || getMeta('article:published_time') || '';
  paragraphs = paragraphs.map(cleanNoise).filter(Boolean);
  const fullText = paragraphs.join('\n\n');
  const wordCount = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.min(18, Math.round(wordCount / 215)));
  let sourceHost = '';
  try { sourceHost = new URL(finalUrl).hostname.replace(/^www\./i, ''); } catch {}

  return {
    ok: paragraphs.length > 0 && wordCount >= 45,
    title,
    byline,
    image,
    publishedAt,
    paragraphs,
    fullText,
    wordCount,
    readingMinutes,
    sourceUrl: finalUrl,
    sourceHost,
  };
}

const MARKET_SPECS = {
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
    { key: 'NEAR', name: 'NEAR Protocol', quote: 'NEAR-USD', digits: 2 }
  ],
  commodities: [
    { key: 'OIL_CRUDE', quote: 'CL=F', digits: 2 },
    { key: 'OIL_BRENT', quote: 'BZ=F', digits: 2 },
    { key: 'GOLD', quote: 'GC=F', digits: 2, thousands: true },
    { key: 'SILVER', quote: 'SI=F', digits: 2 },
    { key: 'NAT_GAS', quote: 'NG=F', digits: 3 },
    { key: 'COPPER', quote: 'HG=F', digits: 3 },
    { key: 'URANIUM', quote: 'URA', digits: 2 }
  ],
  stocks: [
    { key: 'SPY', label: 'S&P 500' },
    { key: 'QQQ', label: 'NASDAQ 100' },
    { key: 'DIA', label: 'DOW JONES' },
    { key: 'IWM', label: 'RUSSELL 2000' },
    { key: 'EWU', label: 'FTSE 100' },
    { key: 'EWG', label: 'DAX 40' },
    { key: 'FEZ', label: 'EURO STOXX 50' },
    { key: 'EWJ', label: 'NIKKEI 225' },
    { key: 'NVDA', label: 'NVIDIA' },
    { key: 'AAPL', label: 'APPLE' },
    { key: 'MSFT', label: 'MICROSOFT' },
    { key: 'AMZN', label: 'AMAZON' },
    { key: 'GOOGL', label: 'ALPHABET' },
    { key: 'TSLA', label: 'TESLA' },
    { key: 'META', label: 'META' }
  ]
};

const MARKET_SYMBOLS = Array.from(new Set([
  ...MARKET_SPECS.crypto,
  ...MARKET_SPECS.commodities,
  ...MARKET_SPECS.stocks
].map(spec => spec.quote || spec.key)));

function formatQuotePrice(price, digits = 2, thousands = false) {
  return thousands
    ? '$' + price.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    : '$' + price.toFixed(digits);
}

function buildMarketPayload(results) {
  const missing = [];
  let okCount = 0;

  const group = (specs) => {
    const out = {};
    for (const spec of specs) {
      const quoteId = spec.quote || spec.key;
      const quote = results[quoteId];
      if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) {
        missing.push(quoteId);
        continue;
      }
      okCount += 1;
      out[spec.key] = {
        symbol: spec.label || spec.key,
        ...(spec.name ? { name: spec.name } : {}),
        price: quote.price,
        ...(typeof quote.change === 'number' && Number.isFinite(quote.change) ? { change24h: Number(quote.change.toFixed(2)) } : {}),
        formatted: formatQuotePrice(quote.price, spec.digits || 2, spec.thousands)
      };
    }
    return out;
  };

  // Build the groups first: each call increments okCount, so reading okCount in the
  // object literal above them would always serialise 0.
  const crypto = group(MARKET_SPECS.crypto);
  const commodities = group(MARKET_SPECS.commodities);
  const stocks = group(MARKET_SPECS.stocks);

  return {
    asOf: new Date().toISOString(),
    delayed: true,
    okCount,
    missing,
    crypto,
    commodities,
    stocks
  };
}

const COINGECKO_CRYPTO_IDS = {
  'BTC-USD': 'bitcoin',
  'ETH-USD': 'ethereum',
  'SOL-USD': 'solana',
  'XRP-USD': 'ripple',
  'DOGE-USD': 'dogecoin',
  'BNB-USD': 'binancecoin',
  'ADA-USD': 'cardano',
  'AVAX-USD': 'avalanche-2',
  'LINK-USD': 'chainlink',
  'NEAR-USD': 'near',
};

const MARKET_STALE_MAX_AGE_MS = 15 * 60 * 1000;
let lastGoodMarketCache = { data: null, timestamp: 0 };

async function fetchYahooChartQuote(sym) {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  for (const host of hosts) {
    try {
      const r = await fetch(`https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        signal: AbortSignal.timeout(4000)
      });
      if (!r.ok) continue;
      const json = await r.json();
      const meta = json.chart && json.chart.result && json.chart.result[0] ? json.chart.result[0].meta : null;
      if (meta && typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0) {
        const price = meta.regularMarketPrice;
        const prev = [meta.chartPreviousClose, meta.previousClose].find(value => typeof value === 'number' && Number.isFinite(value) && value > 0);
        return { price, change: prev ? ((price - prev) / prev) * 100 : undefined };
      }
    } catch (e) {
      // Try secondary host
    }
  }
  return null;
}

async function fetchMarketQuotes() {
  const results = {};
  await Promise.all(MARKET_SYMBOLS.map(async (sym) => {
    const q = await fetchYahooChartQuote(sym);
    if (q) results[sym] = q;
  }));

  // CoinGecko fallback for any crypto symbols Yahoo throttled
  const missingCrypto = MARKET_SPECS.crypto.filter(c => !results[c.quote] && COINGECKO_CRYPTO_IDS[c.quote]);
  if (missingCrypto.length > 0) {
    try {
      const ids = missingCrypto.map(c => COINGECKO_CRYPTO_IDS[c.quote]).join(',');
      const cgRes = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          signal: AbortSignal.timeout(4000)
        }
      );
      if (cgRes.ok) {
        const cg = await cgRes.json();
        for (const spec of missingCrypto) {
          const entry = cg && cg[COINGECKO_CRYPTO_IDS[spec.quote]];
          if (entry && typeof entry.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0) {
            const change = typeof entry.usd_24h_change === 'number' && Number.isFinite(entry.usd_24h_change)
              ? entry.usd_24h_change
              : undefined;
            results[spec.quote] = { price: entry.usd, change };
          }
        }
      }
    } catch (e) {
      // Leave omitted rather than inventing prices.
    }
  }

  const payload = buildMarketPayload(results);
  const fetchedAt = Date.now();
  if (payload.okCount > 0) {
    lastGoodMarketCache = { data: payload, timestamp: fetchedAt };
    marketCache = { data: payload, timestamp: fetchedAt };
    return payload;
  }
  if (lastGoodMarketCache.data && (fetchedAt - lastGoodMarketCache.timestamp < MARKET_STALE_MAX_AGE_MS)) {
    const stalePayload = { ...lastGoodMarketCache.data, stale: true };
    marketCache = { data: stalePayload, timestamp: fetchedAt };
    return stalePayload;
  }
  marketCache = { data: payload, timestamp: fetchedAt };
  return payload;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);
  const pathname = parsedUrl.pathname;

  // Set global CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  // API Route: /api/market
  if (pathname === '/api/market') {
    const isBypass = ['1', 'true'].includes(parsedUrl.searchParams.get('nocache')) || !!parsedUrl.searchParams.get('_t');
    const now = Date.now();
    
    try {
      let data;
      if (!isBypass && marketCache.data && (now - marketCache.timestamp < 30000)) {
        data = marketCache.data;
      } else {
        data = await fetchMarketQuotes();
      }

      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': isBypass ? 'no-cache, no-store' : 'public, max-age=30'
      });
      res.end(JSON.stringify(data));
    } catch (err) {
      console.error('Error fetching market quotes:', err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to fetch market data' }));
    }
    return;
  }

  // API Route: /api/news (Supports both single ?url= and batched ?urls=[...])
  if (pathname === '/api/news') {
    const isBypass = parsedUrl.searchParams.get('nocache') === '1' || !!parsedUrl.searchParams.get('_t');
    const rawUrlsParam = parsedUrl.searchParams.get('urls');

    async function fetchOrGetCachedLocalFeed(targetUrl) {
      const now = Date.now();
      const cached = newsFeedCache.get(targetUrl);
      const ttl = isBypass ? 35000 : 180000;
      if (cached && (now - cached.timestamp < ttl)) {
        return { parsed: cached.parsed, body: cached.body, hit: true, fetchedAt: cached.timestamp };
      }

      try {
        const feedRes = await fetch(targetUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Referer': 'https://www.google.com/'
          },
          signal: AbortSignal.timeout(6000)
        });

        if (!feedRes.ok) {
          throw new Error(`Status ${feedRes.status}`);
        }

        const xmlText = await feedRes.text();
        if (!/<(?:rss|feed|rdf:RDF)(?:\s|>)/i.test(xmlText.slice(0, 8192))) throw new Error('Not an RSS or Atom feed');
        const parsed = parseXmlFeed(xmlText);
        const trimmed = { items: Array.isArray(parsed.items) ? parsed.items.slice(0, 22) : [] };
        const bodyStr = JSON.stringify(trimmed);

        if (newsFeedCache.size >= 160 && !newsFeedCache.has(targetUrl)) {
          const oldestKey = newsFeedCache.keys().next().value;
          if (oldestKey) newsFeedCache.delete(oldestKey);
        }
        const fetchedAt = Date.now();
        newsFeedCache.set(targetUrl, { body: bodyStr, parsed: trimmed, timestamp: fetchedAt });
        return { parsed: trimmed, body: bodyStr, hit: false, fetchedAt };
      } catch (err) {
        if (cached) {
          return { parsed: cached.parsed, body: cached.body, hit: true, fetchedAt: cached.timestamp, stale: true };
        }
        throw err;
      }
    }

    if (rawUrlsParam) {
      let urlsList = [];
      try {
        const parsed = JSON.parse(rawUrlsParam);
        if (Array.isArray(parsed)) {
          urlsList = parsed.filter(u => typeof u === 'string' && isAllowedUrl(u)).slice(0, 10);
        }
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid urls batch parameter' }));
        return;
      }

      const results = {};
      await Promise.allSettled(
        urlsList.map(async (u) => {
          try {
            const { parsed, stale, fetchedAt } = await fetchOrGetCachedLocalFeed(u);
            results[u] = { stale, fetchedAt, items: Array.isArray(parsed?.items) ? parsed.items : [] };
          } catch {
            results[u] = { items: [], stale: true };
          }
        })
      );

      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': isBypass || !urlsList.length || Object.values(results).some(entry => entry.stale) ? 'no-store' : 'public, max-age=180'
      });
      res.end(JSON.stringify({ batch: true, results }));
      return;
    }

    const feedUrl = parsedUrl.searchParams.get('url');
    if (!feedUrl) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'URL query parameter is required' }));
      return;
    }

    if (!isAllowedUrl(feedUrl)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Target domain not permitted on RSS feed allowlist' }));
      return;
    }

    try {
      const { body, hit, stale, fetchedAt } = await fetchOrGetCachedLocalFeed(feedUrl);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': isBypass || stale ? 'no-store' : 'public, max-age=180',
        "X-Feed-Stale": stale ? "1" : "0",
        "X-Feed-Fetched-At": String(fetchedAt),
        "X-Cache": hit ? 'HIT' : 'MISS'
      });
      res.end(body);
    } catch (err) {
      console.error(`Error fetching feed from ${feedUrl}:`, err?.message || err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Failed to fetch feed', details: err?.message || String(err) }));
    }
    return;
  }

  // API Route: /api/extract (SSRF-protected Full-Story Clean Reader)
  if (pathname === '/api/extract') {
    const targetUrl = parsedUrl.searchParams.get('url');
    if (!targetUrl) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'URL query parameter is required' }));
      return;
    }
    if (!isAllowedUrl(targetUrl)) {
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Domain not permitted on clean-reader allowlist' }));
      return;
    }

    const now = Date.now();
    const cached = localExtractCache.get(targetUrl);
    if (cached && now - cached.timestamp < 15 * 60 * 1000) {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=900',
        'X-Cache': 'HIT',
      });
      res.end(JSON.stringify({ ...cached.payload, cached: true }));
      return;
    }

    try {
      const fetchRes = await fetch(targetUrl, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Referer': 'https://www.google.com/',
        },
        signal: AbortSignal.timeout(7000),
      });

      const finalUrl = fetchRes.url || targetUrl;
      if (!isAllowedUrl(finalUrl)) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Redirect destination not on allowlist' }));
        return;
      }

      if (!fetchRes.ok) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: `Publisher returned HTTP ${fetchRes.status}`, sourceUrl: finalUrl }));
        return;
      }

      const html = (await fetchRes.text()).slice(0, 650000);
      const extracted = extractCleanArticleLocal(html, finalUrl);

      if (localExtractCache.size >= 100 && !localExtractCache.has(targetUrl)) {
        const oldest = localExtractCache.keys().next().value;
        if (oldest) localExtractCache.delete(oldest);
      }
      localExtractCache.set(targetUrl, { payload: extracted, timestamp: Date.now() });

      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=900',
        'X-Cache': 'MISS',
      });
      res.end(JSON.stringify({ ...extracted, cached: false }));
    } catch (err) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Unable to extract article', sourceUrl: targetUrl }));
    }
    return;
  }

  // API Route: /api/community (Live Cross-User Community Pulse & Daily 24h Call Crowd Score)
  if (pathname === '/api/community') {
    const sanitizeKey = (raw) => String(raw || '').trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 110);

    if (req.method === 'GET') {
      const type = parsedUrl.searchParams.get('type');
      if (type === 'call') {
        const mode = parsedUrl.searchParams.get('mode') === 'world' ? 'world' : 'crypto';
        const day = sanitizeKey(parsedUrl.searchParams.get('day') || new Date().toISOString().slice(0, 10));
        const key = `call:${mode}:${day}`;
        const tally = localCommunityStore.get(key) || { up: 0, down: 0 };
        const total = tally.up + tally.down;
        const upPct = total > 0 ? Math.round((tally.up / total) * 100) : 50;
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          ok: true, type: 'call', mode, day,
          up: tally.up, down: tally.down, total, upPct, downPct: 100 - upPct,
          live: true, persistent: false,
        }));
        return;
      }

      if (type === 'pulse') {
        const rawIds = parsedUrl.searchParams.get('ids') || '';
        const ids = rawIds.split(',').map(s => s.trim()).filter(Boolean).slice(0, 40);
        const counts = {};
        for (const id of ids) {
          const tally = localCommunityStore.get(`pulse:${sanitizeKey(id)}`);
          if (tally && (tally.up > 0 || tally.down > 0)) {
            counts[id] = tally;
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, type: 'pulse', counts, live: true, persistent: false }));
        return;
      }

      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'Invalid community query type' }));
      return;
    }

    if (req.method === 'POST') {
      let rawBody = '';
      req.on('data', chunk => {
        if (rawBody.length < 16384) rawBody += chunk;
      });
      req.on('end', () => {
        let body = null;
        try {
          body = rawBody ? JSON.parse(rawBody) : null;
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON body' }));
          return;
        }

        if (body && body.type === 'call') {
          const mode = body.mode === 'world' ? 'world' : 'crypto';
          const day = sanitizeKey(body.day || new Date().toISOString().slice(0, 10));
          const direction = body.direction === 'down' ? 'down' : body.direction === 'up' ? 'up' : null;
          if (!direction) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid direction' }));
            return;
          }
          const key = `call:${mode}:${day}`;
          const tally = { ...(localCommunityStore.get(key) || { up: 0, down: 0 }) };
          if (direction === 'up') tally.up += 1;
          else tally.down += 1;
          localCommunityStore.set(key, tally);
          const total = tally.up + tally.down;
          const upPct = total > 0 ? Math.round((tally.up / total) * 100) : 50;
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({
            ok: true, type: 'call', mode, day,
            up: tally.up, down: tally.down, total, upPct, downPct: 100 - upPct,
            live: true, persistent: false,
          }));
          return;
        }

        if (body && body.type === 'pulse') {
          const articleId = typeof body.articleId === 'string' ? body.articleId.trim() : '';
          if (!articleId) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: false, error: 'articleId is required' }));
            return;
          }
          const prevVote = body.prevVote === 'up' || body.prevVote === 'down' ? body.prevVote : null;
          const nextVote = body.nextVote === 'up' || body.nextVote === 'down' ? body.nextVote : null;
          const key = `pulse:${sanitizeKey(articleId)}`;
          const tally = { ...(localCommunityStore.get(key) || { up: 0, down: 0 }) };
          if (prevVote === 'up' && tally.up > 0) tally.up -= 1;
          if (prevVote === 'down' && tally.down > 0) tally.down -= 1;
          if (nextVote === 'up') tally.up += 1;
          if (nextVote === 'down') tally.down += 1;
          localCommunityStore.set(key, tally);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({
            ok: true, type: 'pulse', articleId,
            up: tally.up, down: tally.down, live: true, persistent: false,
          }));
          return;
        }

        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Unsupported community action' }));
      });
      return;
    }
  }

  // Static File Serving from dist/
  if (fs.existsSync(distPath)) {
    // Sanitize path to prevent directory traversal
    let safePath = path.normalize(pathname.replace(/^\/+/, '')).replace(/^(\.\.[\/\\])+/, '');
    if (!safePath || safePath === '.' || safePath === '\\') safePath = 'index.html';
    
    let filePath = path.join(distPath, safePath);

    // If file doesn't exist, fallback to dist/index.html (SPA client routing)
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(distPath, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isNoCache = filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('sw-notifications.js') || filePath.endsWith('registerSW.js') || filePath.endsWith('webmanifest');

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': isNoCache ? 'no-cache, no-store, must-revalidate' : 'public, max-age=86400'
    };

    try {
      const content = fs.readFileSync(filePath);
      res.writeHead(200, headers);
      res.end(content);
      return;
    } catch (readErr) {
      console.error('File read error:', readErr);
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`\n======================================================`);
  console.log(`  Hatty's News Terminal Server is LIVE`);
  console.log(`  Local:   http://localhost:${PORT}`);
  console.log(`  Network: http://0.0.0.0:${PORT}`);
  console.log(`======================================================\n`);
});
