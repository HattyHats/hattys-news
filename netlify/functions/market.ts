import type { Handler } from "@netlify/functions";

type Quote = { price: number; change?: number };

// Every entry must come from a real upstream quote. If a symbol fails we omit it —
// never substitute a plausible-looking constant, because the client renders these
// numbers as live market data.
const CRYPTO = [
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
];

const COMMODITIES = [
  { key: 'OIL_CRUDE', quote: 'CL=F', digits: 2 },
  { key: 'OIL_BRENT', quote: 'BZ=F', digits: 2 },
  { key: 'GOLD', quote: 'GC=F', digits: 2, thousands: true },
  { key: 'SILVER', quote: 'SI=F', digits: 2 },
  { key: 'NAT_GAS', quote: 'NG=F', digits: 3 },
  { key: 'COPPER', quote: 'HG=F', digits: 3 },
  { key: 'URANIUM', quote: 'URA', digits: 2 },
];

const STOCKS = [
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
];

const ALL_SYMBOLS = Array.from(
  new Set([...CRYPTO, ...COMMODITIES, ...STOCKS].map(spec => spec.quote))
);

function formatPrice(price: number, digits = 2, thousands = false): string {
  return thousands
    ? `$${price.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
    : `$${price.toFixed(digits)}`;
}

function buildMarketPayload(results: Record<string, Quote>) {
  const missing: string[] = [];
  let okCount = 0;

  const group = (
    specs: { key: string; quote: string; name?: string; label?: string; digits?: number; thousands?: boolean }[]
  ) => {
    const out: Record<string, { symbol: string; name?: string; price: number; change24h?: number; formatted: string }> = {};
    for (const spec of specs) {
      const quote = results[spec.quote];
      if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) {
        missing.push(spec.quote);
        continue;
      }
      okCount += 1;
      out[spec.key] = {
        symbol: spec.label ?? spec.key,
        ...(spec.name ? { name: spec.name } : {}),
        price: quote.price,
        ...(typeof quote.change === 'number' && Number.isFinite(quote.change) ? { change24h: Number(quote.change.toFixed(2)) } : {}),
        formatted: formatPrice(quote.price, spec.digits ?? 2, spec.thousands),
      };
    }
    return out;
  };

  // Build the groups first: each call increments okCount, so reading okCount in the
  // object literal above them would always serialise 0.
  const crypto = group(CRYPTO);
  const commodities = group(COMMODITIES);
  const stocks = group(STOCKS);

  return {
    asOf: new Date().toISOString(),
    // Yahoo Finance chart data is delayed for most venues; label it honestly.
    delayed: true,
    okCount,
    missing,
    crypto,
    commodities,
    stocks,
  };
}

const COINGECKO_CRYPTO_IDS: Record<string, string> = {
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

const STALE_FALLBACK_MAX_AGE_MS = 15 * 60 * 1000;
let marketCache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
let lastGoodMarketCache: { data: any; timestamp: number } = { data: null, timestamp: 0 };

async function fetchYahooChart(sym: string): Promise<Quote | null> {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  for (const host of hosts) {
    try {
      const r = await fetch(
        `https://${host}/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=1d`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (!r.ok) continue;
      const json: any = await r.json();
      const meta = json.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice) && meta.regularMarketPrice > 0) {
        const price = meta.regularMarketPrice;
        const prev = [meta.chartPreviousClose, meta.previousClose].find(value => typeof value === 'number' && Number.isFinite(value) && value > 0);
        return { price, change: prev ? ((price - prev) / prev) * 100 : undefined };
      }
    } catch {
      // Try next host
    }
  }
  return null;
}

async function fetchQuotes(): Promise<Record<string, Quote>> {
  const results: Record<string, Quote> = {};
  await Promise.all(
    ALL_SYMBOLS.map(async (sym) => {
      const q = await fetchYahooChart(sym);
      if (q) results[sym] = q;
    })
  );

  // If Yahoo throttled any crypto symbols, fill only the missing ones from CoinGecko
  const missingCrypto = CRYPTO.filter(c => !results[c.quote] && COINGECKO_CRYPTO_IDS[c.quote]);
  if (missingCrypto.length > 0) {
    try {
      const ids = missingCrypto.map(c => COINGECKO_CRYPTO_IDS[c.quote]).join(',');
      const cgRes = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`,
        {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (cgRes.ok) {
        const cg: any = await cgRes.json();
        for (const spec of missingCrypto) {
          const cgId = COINGECKO_CRYPTO_IDS[spec.quote];
          const entry = cg?.[cgId];
          if (entry && typeof entry.usd === 'number' && Number.isFinite(entry.usd) && entry.usd > 0) {
            const change = typeof entry.usd_24h_change === 'number' && Number.isFinite(entry.usd_24h_change)
              ? entry.usd_24h_change
              : undefined;
            results[spec.quote] = { price: entry.usd, change };
          }
        }
      }
    } catch {
      // Leave missing symbols omitted rather than inventing prices.
    }
  }

  return results;
}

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

  const now = Date.now();
  const isBypass =
    event.queryStringParameters?.nocache === "1" ||
    event.queryStringParameters?.nocache === "true" ||
    !!event.queryStringParameters?._t;

  if (!isBypass && marketCache.data && now - marketCache.timestamp < 30000) {
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=30",
      },
      body: JSON.stringify(marketCache.data),
    };
  }

  try {
    const results = await fetchQuotes();
    const payload = buildMarketPayload(results);
    const fetchedAt = Date.now();

    // Never wipe a valid cached market snapshot with an upstream 429/0-quote failure.
    // Serve last-known-good real quotes (marked stale with their original asOf) for up to 15m.
    let responsePayload: any = payload;
    if (payload.okCount > 0) {
      lastGoodMarketCache = { data: payload, timestamp: fetchedAt };
      marketCache = { data: payload, timestamp: fetchedAt };
    } else if (
      lastGoodMarketCache.data &&
      fetchedAt - lastGoodMarketCache.timestamp < STALE_FALLBACK_MAX_AGE_MS
    ) {
      responsePayload = { ...lastGoodMarketCache.data, stale: true };
      marketCache = { data: responsePayload, timestamp: fetchedAt };
    } else {
      marketCache = { data: payload, timestamp: fetchedAt };
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": isBypass
          ? "no-store, no-cache, must-revalidate, proxy-revalidate"
          : "public, max-age=30, s-maxage=30",
        ...(isBypass ? { "Pragma": "no-cache", "Expires": "0" } : {}),
      },
      body: JSON.stringify(responsePayload),
    };
  } catch (error: any) {
    console.error("Error in netlify /api/market:", error?.message || error);
    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
      body: JSON.stringify({
        asOf: new Date().toISOString(),
        delayed: true,
        okCount: 0,
        missing: ALL_SYMBOLS,
        unavailable: true,
        crypto: {},
        commodities: {},
        stocks: {},
      }),
    };
  }
};
