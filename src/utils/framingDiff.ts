import { Article } from '../types';

export type FramingToneType =
  | 'NEUTRAL WIRE'
  | 'MARKET-FOCUSED'
  | 'URGENT / DRAMATIC'
  | 'ANALYTICAL';

export interface OutletFramingAnalysis {
  articleId: string;
  tone: FramingToneType;
  toneBadgeClass: string;
  toneReason: string;
  uniqueDetails: string[];
  omittedCoreFacts: string[];
}

export interface ClusterFramingDiff {
  sharedFacts: string[];
  agreementPct: number;
  byArticleId: Record<string, OutletFramingAnalysis>;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'been', 'will', 'would', 'could',
  'should', 'their', 'about', 'after', 'before', 'over', 'under', 'into', 'onto', 'amid', 'says',
  'said', 'report', 'reports', 'reported', 'according', 'news', 'breaking', 'update', 'latest',
  'today', 'yesterday', 'tomorrow', 'week', 'month', 'year', 'years', 'time', 'first', 'more',
  'than', 'also', 'just', 'like', 'some', 'many', 'most', 'very', 'much', 'even', 'back', 'still',
  'here', 'there', 'where', 'when', 'what', 'which', 'while', 'were', 'being', 'between', 'through',
  'during', 'since', 'until', 'against', 'without', 'within', 'around', 'among', 'across', 'behind',
  'following', 'including', 'despite', 'toward', 'towards', 'another', 'other', 'others', 'every',
  'both', 'each', 'only', 'make', 'makes', 'made', 'take', 'takes', 'took', 'give', 'gives', 'show',
  'shows', 'shown', 'come', 'comes', 'came', 'goes', 'went', 'going', 'gets', 'getting', 'want',
  'wants', 'need', 'needs', 'look', 'looks', 'looking', 'call', 'calls', 'called', 'told', 'tell',
  'tells', 'know', 'knows', 'think', 'thinks', 'find', 'found', 'keep', 'keeps', 'kept', 'move',
  'moves', 'moving', 'part', 'high', 'next', 'last', 'full', 'live', 'wire', 'read', 'story',
]);

const URGENT_DRAMATIC_RE =
  /\b(crash|crashes|crashing|plunge|plunges|plunged|slams|slammed|blasts|blasted|fury|chaos|panic|shock|shocking|brutal|collapse|collapses|collapsed|catastrophe|crisis|alarm|warns|warning|fears|feared|soars|soaring|explodes|skyrockets|bloodbath|wipeout|hammered|tumbles|freefall|devastating|deadly|urgent|emergency|explosive|bombshell|meltdown|disaster)\b|!/i;

const MARKET_FOCUSED_RE =
  /\b(price|prices|rally|rallies|bull|bullish|bear|bearish|etf|etfs|inflows|outflows|volume|traders|investors|wall street|market|markets|stocks|shares|yield|yields|valuation|earnings|revenue|profit|fed|rate cut|rates|liquidity|short squeeze|liquidation|liquidations|treasury|billion|million|trillion|bps|basis points|gdp|cpi|inflation|tariff|tariffs)\b|\$\d|\d+(?:\.\d+)?%/i;

const ANALYTICAL_RE =
  /\b(why|how|analysis|explainer|what it means|what to know|inside|deep dive|outlook|forecast|study|data shows|research|debate|implications|strategy|behind the|unpacking|could reshape|signals|questions remain|raises questions|long-term|impact on)\b|\?/i;

function extractConcreteFacts(text: string): { display: string; norm: string; priority: number }[] {
  const results: { display: string; norm: string; priority: number }[] = [];
  const seen = new Set<string>();

  const add = (display: string, priority: number) => {
    const clean = display.trim().replace(/^[,.;:("']+|[.,;:)"']+$/g, '');
    if (clean.length < 2 || clean.length > 34) return;
    const norm = clean.toLowerCase();
    if (STOP_WORDS.has(norm) || seen.has(norm)) return;
    seen.add(norm);
    results.push({ display: clean, norm, priority });
  };

  // 1. Monetary figures ($71K, $2.4B, $100,000, €50M)
  const moneyMatches = text.match(/(?:\$|€|£)\d[\d,.]*(?:\s?(?:[KMBT]|billion|million|trillion|thousand))?\b/gi) || [];
  for (const m of moneyMatches) add(m.replace(/\s+/g, ' '), 5);

  // 2. Percentages & basis points (5%, 12.4%, 50 bps)
  const pctMatches = text.match(/\b\d+(?:\.\d+)?(?:\s?%|\s?percent|\s?bps)\b/gi) || [];
  for (const m of pctMatches) add(m.replace(/\s+percent/i, '%'), 5);

  // 3. Acronyms & Tickers (SEC, NATO, ETF, BTC, NVDA, UN, EU, OPEC, AI, GDP, CPI)
  const acronymMatches = text.match(/\b[A-Z]{2,6}\b/g) || [];
  for (const a of acronymMatches) {
    if (!['THE', 'AND', 'FOR', 'NOT', 'BUT', 'ALL', 'NEW', 'NOW', 'HOW', 'WHY', 'WHO', 'ARE', 'WAS', 'HAS', 'ITS', 'OUT', 'TOP', 'ONE', 'TWO'].includes(a)) {
      add(a, 4);
    }
  }

  // 4. Multi-word Proper Nouns / Entities (e.g. "Federal Reserve", "White House", "BlackRock", "Supreme Court")
  const BOUNDARY_WEAK = new Set([
    'a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'by', 'as', 'is', 'are', 'was', 'be',
    'or', 'no', 'not', 'nor', 'but', 'and', 'its', 'his', 'her', 'our', 'who', 'how', 'why',
    'new', 'all', 'one', 'two', 'has', 'had', 'may', 'can', 'now', 'out', 'off', 'up', 'via',
  ]);
  const properPhraseMatches = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2}\b/g) || [];
  for (const p of properPhraseMatches) {
    const words = p.split(/\s+/).map(w => w.toLowerCase());
    if (words.some(w => STOP_WORDS.has(w) || BOUNDARY_WEAK.has(w))) continue;
    add(p, 4);
  }

  // 5. Single capitalized entities (mid-sentence or strong names like Bitcoin, Nvidia, China, Congress, Trump, Solana)
  const capWordMatches = text.match(/\b[A-Z][a-z]{3,18}\b/g) || [];
  for (const w of capWordMatches) {
    if (!STOP_WORDS.has(w.toLowerCase())) {
      add(w, 3);
    }
  }

  // 6. Significant numbers with units (e.g. "100 days", "500 troops", "24 hours", "30 nations")
  const unitMatches = text.match(/\b\d[\d,.]*\s+(?:days|hours|weeks|months|years|troops|soldiers|nations|countries|states|banks|jobs|votes|seats|barrels|satellites|tokens|coins)\b/gi) || [];
  for (const u of unitMatches) add(u, 4);

  // 7. High-signal content keywords (5+ letters)
  const wordMatches = text.toLowerCase().match(/\b[a-z]{5,18}\b/g) || [];
  for (const w of wordMatches) {
    if (!STOP_WORDS.has(w)) {
      add(w, 1);
    }
  }

  return results;
}

function classifyFramingTone(article: Article): {
  tone: FramingToneType;
  toneBadgeClass: string;
  toneReason: string;
} {
  const title = article.title || '';
  const combined = `${title} ${(article.snippet || '').slice(0, 220)}`;

  const urgentTitle = URGENT_DRAMATIC_RE.test(title);
  const urgentCombined = (combined.match(new RegExp(URGENT_DRAMATIC_RE.source, 'gi')) || []).length;
  const marketHits = (combined.match(new RegExp(MARKET_FOCUSED_RE.source, 'gi')) || []).length;
  const analyticalHits = (combined.match(new RegExp(ANALYTICAL_RE.source, 'gi')) || []).length;

  if (urgentTitle || urgentCombined >= 2) {
    return {
      tone: 'URGENT / DRAMATIC',
      toneBadgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/35',
      toneReason: 'High-urgency headline language emphasizing shock, risk, or rapid escalation.',
    };
  }
  if (marketHits >= 2 || (MARKET_FOCUSED_RE.test(title) && marketHits >= 1)) {
    return {
      tone: 'MARKET-FOCUSED',
      toneBadgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/35',
      toneReason: 'Frames the development around price action, capital flows, or investor impact.',
    };
  }
  if (analyticalHits >= 1) {
    return {
      tone: 'ANALYTICAL',
      toneBadgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/35',
      toneReason: 'Explainer or context-driven framing focused on causes and downstream implications.',
    };
  }
  return {
    tone: 'NEUTRAL WIRE',
    toneBadgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35',
    toneReason: 'Direct, matter-of-fact wire reporting with minimal editorializing.',
  };
}

export function analyzeClusterFraming(articles: Article[]): ClusterFramingDiff {
  if (!articles || articles.length === 0) {
    return { sharedFacts: [], agreementPct: 0, byArticleId: {} };
  }

  const perArticleFacts = articles.map(art => {
    const text = `${art.title} ${art.snippet || ''}`;
    const facts = extractConcreteFacts(text);
    const factMap = new Map<string, { display: string; priority: number }>();
    for (const f of facts) {
      if (!factMap.has(f.norm)) {
        factMap.set(f.norm, { display: f.display, priority: f.priority });
      }
    }
    return { article: art, facts, factMap };
  });

  // Count how many distinct outlets mention each fact
  const globalCounts = new Map<string, { count: number; display: string; priority: number }>();
  for (const item of perArticleFacts) {
    for (const [norm, info] of item.factMap.entries()) {
      const existing = globalCounts.get(norm);
      if (existing) {
        existing.count += 1;
        if (info.priority > existing.priority || (info.display[0] === info.display[0].toUpperCase() && existing.display[0] !== existing.display[0].toUpperCase())) {
          existing.display = info.display;
          existing.priority = Math.max(existing.priority, info.priority);
        }
      } else {
        globalCounts.set(norm, { count: 1, display: info.display, priority: info.priority });
      }
    }
  }

  // Agreed Core Facts: reported by >= 2 outlets, ranked by cross-outlet frequency & factual specificity
  const sharedEntries = Array.from(globalCounts.entries())
    .filter(([, v]) => v.count >= 2 && (v.priority >= 3 || v.count >= Math.min(3, articles.length)))
    .sort((a, b) => b[1].count - a[1].count || b[1].priority - a[1].priority);

  // Remove redundant sub-words when a multi-word phrase is already included (e.g. skip "Reserve" if "Federal Reserve" is in list)
  const sharedFacts: string[] = [];
  const sharedNormSet = new Set<string>();
  for (const [norm, info] of sharedEntries) {
    if (sharedFacts.some(existing => existing.toLowerCase().includes(norm))) continue;
    sharedFacts.push(info.display);
    sharedNormSet.add(norm);
    if (sharedFacts.length >= 8) break;
  }

  // Shared-fact overlap: the average pairwise overlap (Jaccard) of high-signal facts
  // (figures, percentages, acronyms, named entities) across the outlets being compared.
  // This is a measured quantity — earlier versions derived a "FACTUAL AGREEMENT" score
  // purely from how many outlets were found (76/82/88 + bonus), which was not a measurement.
  const factSets = perArticleFacts
    .map(item => new Set(item.facts.filter(f => f.priority >= 3).map(f => f.norm)))
    .filter(set => set.size > 0);

  let agreementPct = 0;
  if (factSets.length >= 2) {
    let pairSum = 0;
    let pairCount = 0;
    for (let i = 0; i < factSets.length; i++) {
      for (let j = i + 1; j < factSets.length; j++) {
        let shared = 0;
        for (const norm of factSets[i]) {
          if (factSets[j].has(norm)) shared++;
        }
        const union = factSets[i].size + factSets[j].size - shared;
        if (union > 0) {
          pairSum += shared / union;
          pairCount++;
        }
      }
    }
    if (pairCount > 0) {
      agreementPct = Math.round((pairSum / pairCount) * 100);
    }
  }

  // Core majority facts (for omission detection): high-priority figures/entities in >= 50% (and >= 2) of outlets
  const majorityThreshold = Math.max(2, Math.ceil(articles.length * 0.55));
  const majorityCore = sharedEntries
    .filter(([, v]) => v.count >= majorityThreshold && v.priority >= 4)
    .slice(0, 5);

  const byArticleId: Record<string, OutletFramingAnalysis> = {};

  for (const item of perArticleFacts) {
    const toneInfo = classifyFramingTone(item.article);

    // Unique details mentioned ONLY by this outlet (priority >= 3: numbers, $, %, acronyms, entities)
    const uniqueDetails: string[] = [];
    const sortedOwn = [...item.facts].sort((a, b) => b.priority - a.priority);
    for (const f of sortedOwn) {
      if (f.priority < 3) continue;
      const g = globalCounts.get(f.norm);
      if (g && g.count === 1) {
        // Avoid duplicating something that's a substring of a shared phrase or already captured
        if (sharedFacts.some(sf => sf.toLowerCase().includes(f.norm) || f.norm.includes(sf.toLowerCase()))) {
          continue;
        }
        if (uniqueDetails.some(u => u.toLowerCase().includes(f.norm) || f.norm.includes(u.toLowerCase()))) {
          continue;
        }
        uniqueDetails.push(f.display);
        if (uniqueDetails.length >= 4) break;
      }
    }

    // Omission check: high-priority core facts/figures mentioned by majority of other desks but absent here
    const omittedCoreFacts: string[] = [];
    for (const [norm, info] of majorityCore) {
      if (!item.factMap.has(norm)) {
        omittedCoreFacts.push(info.display);
        if (omittedCoreFacts.length >= 3) break;
      }
    }

    byArticleId[item.article.id] = {
      articleId: item.article.id,
      ...toneInfo,
      uniqueDetails,
      omittedCoreFacts,
    };
  }

  return {
    sharedFacts,
    agreementPct,
    byArticleId,
  };
}
