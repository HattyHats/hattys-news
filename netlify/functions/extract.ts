import { Handler } from "@netlify/functions";

// Strict domain allowlist (identical to /api/news) to prevent SSRF
const ALLOWED_ARTICLE_DOMAINS = [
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
    return ALLOWED_ARTICLE_DOMAINS.some(d => hostname === d || hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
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

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s*,\s*external\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const BOILERPLATE_PATTERNS = [
  /^(subscribe|sign up|log in|login|register|advertisement|sponsored|read more|related:|share this|follow us|download the app|get the app|cookie|privacy policy|terms of service|all rights reserved|copyright ©)/i,
  /\b(sign up for our newsletter|subscribe to our newsletter|enter your email|manage your cookies|accept all cookies|javascript is disabled|enable javascript)\b/i,
  /^(photo:|image:|credit:|source:|getty images|reuters\/|ap photo)/i,
];

function isBoilerplateParagraph(text: string): boolean {
  if (text.length < 38) return true;
  if (text.split(/\s+/).length < 7) return true;
  return BOILERPLATE_PATTERNS.some(re => re.test(text));
}

function extractMetaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m && m[1] ? decodeHtmlEntities(m[1]).trim() : '';
}

interface JsonLdExtraction {
  articleBody: string;
  author: string;
  image: string;
  headline: string;
  publishedAt: string;
}

function extractFromJsonLd(html: string): JsonLdExtraction {
  const result: JsonLdExtraction = {
    articleBody: '',
    author: '',
    image: '',
    headline: '',
    publishedAt: '',
  };

  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const inspectNode = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(inspectNode);
      return;
    }
    if (Array.isArray(node['@graph'])) {
      node['@graph'].forEach(inspectNode);
    }

    const typeVal = Array.isArray(node['@type']) ? node['@type'].join(' ') : String(node['@type'] || '');
    const isArticleLike = /article|news|report|blogposting/i.test(typeVal) || typeof node.articleBody === 'string';
    if (!isArticleLike) return;

    if (typeof node.articleBody === 'string' && node.articleBody.length > result.articleBody.length) {
      result.articleBody = decodeHtmlEntities(node.articleBody).trim();
    }
    if (!result.headline && typeof node.headline === 'string') {
      result.headline = decodeHtmlEntities(node.headline).trim();
    }
    if (!result.publishedAt && typeof node.datePublished === 'string') {
      result.publishedAt = node.datePublished.trim();
    }
    if (!result.author && node.author) {
      if (typeof node.author === 'string') {
        result.author = node.author.trim();
      } else if (Array.isArray(node.author)) {
        const names = node.author
          .map((a: any) => (typeof a === 'string' ? a : a?.name))
          .filter((n: any) => typeof n === 'string' && n.trim());
        if (names.length > 0) result.author = names.slice(0, 3).join(', ');
      } else if (typeof node.author.name === 'string') {
        result.author = node.author.name.trim();
      }
    }
    if (!result.image && node.image) {
      if (typeof node.image === 'string') {
        result.image = node.image.trim();
      } else if (Array.isArray(node.image)) {
        const first = node.image[0];
        result.image = typeof first === 'string' ? first : first?.url || '';
      } else if (typeof node.image.url === 'string') {
        result.image = node.image.url.trim();
      }
    }
  };

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const rawJson = match[1].trim();
      if (!rawJson) continue;
      const parsed = JSON.parse(rawJson);
      inspectNode(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  return result;
}

function cleanParagraphNoise(text: string): string {
  return text
    .replace(/\s*,\s*external\b/gi, '')
    .replace(/\s+\./g, '.')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitLongTextToParagraphs(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const explicit = cleaned
    .split(/\n{2,}/)
    .map(p => cleanParagraphNoise(p))
    .filter(p => !isBoilerplateParagraph(p));

  if (explicit.length >= 2) {
    return explicit.slice(0, 18);
  }

  // Group single-block JSON-LD text into readable 2-3 sentence paragraphs
  const sentences = cleanParagraphNoise(cleaned)
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/)
    .map(s => s.trim())
    .filter(Boolean);

  if (sentences.length <= 2) {
    return cleaned.length >= 40 ? [cleaned] : [];
  }

  const out: string[] = [];
  let buffer: string[] = [];
  let charCount = 0;
  for (const s of sentences) {
    buffer.push(s);
    charCount += s.length;
    if (buffer.length >= 3 || charCount >= 320) {
      out.push(buffer.join(' '));
      buffer = [];
      charCount = 0;
      if (out.length >= 16) break;
    }
  }
  if (buffer.length > 0 && out.length < 16) {
    out.push(buffer.join(' '));
  }
  return out;
}

function extractCleanArticle(html: string, finalUrl: string) {
  const jsonLd = extractFromJsonLd(html);

  const ogTitle = extractMetaContent(html, 'og:title') || extractMetaContent(html, 'twitter:title');
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = jsonLd.headline || ogTitle || (titleTagMatch ? stripTags(titleTagMatch[1]) : '');

  const byline =
    jsonLd.author ||
    extractMetaContent(html, 'author') ||
    extractMetaContent(html, 'article:author') ||
    extractMetaContent(html, 'byl') ||
    '';

  let image =
    extractMetaContent(html, 'og:image') ||
    extractMetaContent(html, 'twitter:image') ||
    jsonLd.image ||
    '';
  if (image && image.startsWith('http://')) {
    image = image.replace(/^http:\/\//i, 'https://');
  }

  const publishedAt =
    jsonLd.publishedAt ||
    extractMetaContent(html, 'article:published_time') ||
    extractMetaContent(html, 'pubdate') ||
    '';

  let paragraphs: string[] = [];
  if (jsonLd.articleBody && jsonLd.articleBody.length >= 320) {
    paragraphs = splitLongTextToParagraphs(jsonLd.articleBody);
  }

  // Fallback / supplement: parse semantic <article> or <main> HTML paragraphs
  if (paragraphs.length < 2) {
    const sanitized = html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|iframe|nav|header|footer|aside|form|button|figure|figcaption)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const articleMatch = sanitized.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const mainMatch = sanitized.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const scopeHtml =
      (articleMatch && articleMatch[1].length > 300 ? articleMatch[1] : '') ||
      (mainMatch && mainMatch[1].length > 300 ? mainMatch[1] : '') ||
      sanitized;

    const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    const seen = new Set<string>();
    const domParas: string[] = [];
    let pMatch: RegExpExecArray | null;

    while ((pMatch = pRegex.exec(scopeHtml)) !== null) {
      const text = stripTags(pMatch[1]);
      if (isBoilerplateParagraph(text)) continue;
      const key = text.toLowerCase().slice(0, 60);
      if (seen.has(key)) continue;
      seen.add(key);
      domParas.push(text);
      if (domParas.length >= 18) break;
    }

    if (domParas.join(' ').length > paragraphs.join(' ').length) {
      paragraphs = domParas;
    }
  }

  paragraphs = paragraphs.map(cleanParagraphNoise).filter(Boolean);
  const fullText = paragraphs.join('\n\n');
  const wordCount = fullText ? fullText.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.min(18, Math.round(wordCount / 215)));

  let sourceHost = '';
  try {
    sourceHost = new URL(finalUrl).hostname.replace(/^www\./i, '');
  } catch {}

  return {
    ok: paragraphs.length > 0 && wordCount >= 45,
    title,
    byline: byline.length <= 120 ? byline : byline.slice(0, 120),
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

// 15-minute warm cache (max 100 extracted articles)
const extractCache = new Map<string, { payload: any; timestamp: number }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export const handler: Handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
      body: "",
    };
  }

  const targetUrl = event.queryStringParameters?.url;
  if (!targetUrl) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ ok: false, error: "URL parameter is required" }),
    };
  }

  if (!isAllowedUrl(targetUrl)) {
    return {
      statusCode: 403,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ ok: false, error: "Domain not permitted on clean-reader allowlist" }),
    };
  }

  const now = Date.now();
  const cached = extractCache.get(targetUrl);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=900, s-maxage=900",
        "X-Cache": "HIT",
      },
      body: JSON.stringify({ ...cached.payload, cached: true }),
    };
  }

  try {
    const response = await fetch(targetUrl, {
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://www.google.com/",
      },
      signal: AbortSignal.timeout(7000),
    });

    const finalUrl = response.url || targetUrl;
    if (!isAllowedUrl(finalUrl)) {
      return {
        statusCode: 403,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ ok: false, error: "Redirect destination not on allowlist" }),
      };
    }

    if (!response.ok) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ ok: false, error: `Publisher returned HTTP ${response.status}`, sourceUrl: finalUrl }),
      };
    }

    const html = (await response.text()).slice(0, 650000);
    const extracted = extractCleanArticle(html, finalUrl);

    if (extractCache.size >= 100 && !extractCache.has(targetUrl)) {
      const oldest = extractCache.keys().next().value;
      if (oldest) extractCache.delete(oldest);
    }
    extractCache.set(targetUrl, { payload: extracted, timestamp: Date.now() });

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=900, s-maxage=900",
        "X-Cache": "MISS",
      },
      body: JSON.stringify({ ...extracted, cached: false }),
    };
  } catch (err: any) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ ok: false, error: err?.message || "Unable to extract article", sourceUrl: targetUrl }),
    };
  }
};
