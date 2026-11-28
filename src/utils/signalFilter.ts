import { Article } from '../types';

export interface SignalAnalysis {
  isClickbait: boolean;
  isHardSignal: boolean;
  reason?: string;
}

const SPONSORED_OR_PR_REGEX = /\b(sponsored|press release|paid post|partner content|advertorial)\b|\[(sponsored|pr|ad)\]/i;

const PRICE_PREDICTION_FLUFF_REGEX =
  /\b(price prediction|price predictions|could hit \$|could reach \$|could surge to|could soar to|will it hit \$|can it reach \$|100x|1000x|10,000x|to the moon|millionaire maker|make you a millionaire|ready to explode|set to explode|about to explode)\b/i;

const HYPE_LISTICLE_REGEX =
  /\b(top \d+ cryptos? to buy|best \d+ altcoins?|best \d+ meme coins?|coins? to watch this week|must[- ]buy|you won['’]t believe|shocking truth|secretly buying|analysts? say .* could|experts? predict|here['’]s why .* could|why .* might rally \d{2,}%|what you need to know|everything you need to know|\d+ things to know|\d+ reasons why)\b/i;

const SOFT_CLICKBAIT_OPENER_REGEX =
  /^(here['’]s why|here is why|this is why|why is everyone|could this be|is it too late to|should you buy|will .* reach \$)/i;

const DATA_DENSE_HEADLINE_REGEX =
  /(\$?\d+(\.\d+)?\s?(%|billion|million|trillion|bps|b\b|m\b|k\b)|q[1-4]\s?202\d)/i;

const HARD_SIGNAL_REGEX =
  /\b(sec|cftc|doj|treasury|fed|federal reserve|fomc|cpi|inflation|gdp|interest rate|etf inflow|etf outflow|spot etf|blackrock|fidelity|hack|hacked|exploit|exploited|drained|bankruptcy|insolvency|indictment|lawsuit|subpoena|court|verdict|sanctions|ceasefire|treaty|summit|parliament|election|central bank|acquisition|merger|quarterly earnings|tariff|tariffs|nuclear|earthquake)\b/i;

const WIRE_DESK_SOURCES = new Set([
  'reuters',
  'associated press',
  'bbc world',
  'npr politics',
  'pbs newshour',
  'dw news',
  'france 24',
  'al jazeera',
  'un news',
  'nhk world',
  'nasa',
  'the block',
  'blockworks',
  'coindesk',
]);

export function analyzeSignalQuality(article: Pick<Article, 'title' | 'snippet' | 'src'>): SignalAnalysis {
  const title = article.title || '';
  const combined = `${title} ${article.snippet || ''}`;
  const srcLower = (article.src || '').toLowerCase();

  if (SPONSORED_OR_PR_REGEX.test(combined)) {
    return { isClickbait: true, isHardSignal: false, reason: 'Sponsored / PR' };
  }

  const isHardWire = HARD_SIGNAL_REGEX.test(combined) || WIRE_DESK_SOURCES.has(srcLower);

  if (PRICE_PREDICTION_FLUFF_REGEX.test(title) || /[!?]{2,}/.test(title)) {
    return { isClickbait: true, isHardSignal: false, reason: 'Speculative price hype' };
  }

  if (HYPE_LISTICLE_REGEX.test(title) && !HARD_SIGNAL_REGEX.test(title)) {
    return { isClickbait: true, isHardSignal: false, reason: 'Opinion / Clickbait' };
  }

  if (SOFT_CLICKBAIT_OPENER_REGEX.test(title.trim()) && !HARD_SIGNAL_REGEX.test(title)) {
    return { isClickbait: true, isHardSignal: false, reason: 'Speculative question / Opener' };
  }

  return {
    isClickbait: false,
    isHardSignal: isHardWire,
  };
}

/**
 * Feature 4: Smart Signal Ranking Score
 * Rewards hard-news dispatches, data-dense headlines, and official wire desks while penalizing clickbait/fluff.
 */
export function scoreArticleSignalRank(article: Pick<Article, 'title' | 'snippet' | 'src'>): number {
  const analysis = analyzeSignalQuality(article);
  if (analysis.isClickbait) return -30;

  let score = 0;
  const title = article.title || '';
  if (analysis.isHardSignal) score += 15;
  if (DATA_DENSE_HEADLINE_REGEX.test(title)) score += 10;
  if (WIRE_DESK_SOURCES.has((article.src || '').toLowerCase())) score += 8;
  if (SOFT_CLICKBAIT_OPENER_REGEX.test(title.trim())) score -= 12;
  if (title.endsWith('?') && !HARD_SIGNAL_REGEX.test(title)) score -= 8;

  return score;
}
