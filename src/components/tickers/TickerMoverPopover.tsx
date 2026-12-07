import React from 'react';
import { createPortal } from 'react-dom';
import { Zap, Clock, BookOpen, ExternalLink, Filter } from 'lucide-react';
import { Article } from '../../types';
import { ASSET_DEFINITIONS } from '../../config/assets';
import { getOutletBadge } from '../../utils/classifier';
import { formatTimeAgo } from '../../utils/formatters';

const EXTRA_SYMBOL_PATTERNS: Record<string, RegExp> = {
  WTI: /\b(oil|crude|wti|brent|opec|petroleum|barrel|energy)\b/i,
  BRENT: /\b(oil|crude|brent|opec|petroleum|barrel|energy)\b/i,
  OIL: /\b(oil|crude|brent|wti|opec|petroleum|barrel|energy)\b/i,
  OIL_CRUDE: /\b(oil|crude|brent|wti|opec|petroleum|barrel|energy)\b/i,
  XAU: /\b(gold|bullion|precious metal|xau)\b/i,
  XAG: /\b(silver|precious metal|xag)\b/i,
  NATGAS: /\b(natural gas|natgas|lng|gas prices)\b/i,
  EWU: /\b(uk|britain|british|london|ftse|bank of england)\b/i,
  EWG: /\b(germany|german|dax|berlin|frankfurt|eurozone)\b/i,
  FEZ: /\b(europe|european|eu|ecb|eurozone|brussels)\b/i,
  EWJ: /\b(japan|japanese|nikkei|tokyo|yen|boj)\b/i,
  SPY: /\b(s&p|sp500|wall street|stocks|equities|fed|federal reserve|market)\b/i,
  QQQ: /\b(nasdaq|tech stocks|big tech|ai|semiconductor|chips)\b/i,
  DIA: /\b(dow jones|dow|wall street|blue chip|stocks)\b/i,
  IWM: /\b(russell|small[- ]cap|us economy|fed|rates)\b/i,
};

export function findTopHeadlinesForAsset(
  symbol: string,
  articles: Article[],
  limit = 2
): Article[] {
  if (!symbol || !articles || articles.length === 0) return [];
  const clean = symbol.trim().replace(/^\$/, '').toUpperCase();

  const def = ASSET_DEFINITIONS.find(
    d =>
      d.symbol.toUpperCase() === clean ||
      d.id.toUpperCase() === clean ||
      d.marketKey?.toUpperCase() === clean
  );
  const regex =
    def?.regex ||
    EXTRA_SYMBOL_PATTERNS[clean] ||
    new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');

  const scored: { article: Article; score: number }[] = [];
  for (const art of articles) {
    const inTitle = regex.test(art.title);
    const inSnippet = !inTitle && art.snippet ? regex.test(art.snippet) : false;
    if (!inTitle && !inSnippet) continue;
    const hoursOld = Math.max(0, (Date.now() - art.date.getTime()) / 3600000);
    const score = (inTitle ? 100 : 40) + Math.max(0, 36 - hoursOld);
    scored.push({ article: art, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(s => s.article);
}

export interface HoveredTickerData {
  symbol: string;
  filterSymbol: string;
  name: string;
  formatted: string;
  change24h: number;
  rect: DOMRect;
  placement: 'below' | 'above';
  externalUrl?: string;
}

interface TickerMoverPopoverProps {
  data: HoveredTickerData | null;
  headlines: Article[];
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onOpenArticle?: (article: Article) => void;
  onFilterSymbol?: (symbol: string) => void;
}

export function TickerMoverPopover({
  data,
  headlines,
  onMouseEnter,
  onMouseLeave,
  onOpenArticle,
  onFilterSymbol,
}: TickerMoverPopoverProps) {
  if (!data || typeof document === 'undefined') return null;

  const isUp = data.change24h >= 0;
  const isBigMover = Math.abs(data.change24h) >= 2;
  const width = 352;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const centerX = data.rect.left + data.rect.width / 2;
  const left = Math.max(12, Math.min(viewportW - width - 12, centerX - width / 2));

  const style: React.CSSProperties =
    data.placement === 'above'
      ? {
          position: 'fixed',
          left,
          bottom: (typeof window !== 'undefined' ? window.innerHeight : 800) - data.rect.top + 8,
          width,
          zIndex: 99990,
        }
      : {
          position: 'fixed',
          left,
          top: data.rect.bottom + 8,
          width,
          zIndex: 99990,
        };

  return createPortal(
    <div
      style={style}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="rounded-xl border border-[var(--border)] bg-[var(--surface-solid)]/98 backdrop-blur-xl shadow-2xl text-[var(--ink)] overflow-hidden animate-[fadeIn_0.14s_ease_both]"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2 bg-black/5 dark:bg-white/[0.03]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Zap
            className={`w-3.5 h-3.5 shrink-0 ${
              isBigMover
                ? isUp
                  ? 'text-emerald-400 fill-emerald-400'
                  : 'text-rose-400 fill-rose-400'
                : 'text-amber-400'
            }`}
          />
          <span className="font-mono text-[10.5px] font-black uppercase tracking-wider whitespace-nowrap">
            {isBigMover ? `HEADLINES MENTIONING ${data.symbol}` : `${data.symbol} MARKET PULSE`}
          </span>
        </div>

        <span
          className={`font-mono text-[10.5px] font-black px-1.5 py-0.5 rounded shrink-0 ${
            isUp
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
              : 'bg-rose-500/15 text-rose-400 border border-rose-500/35'
          }`}
        >
          {data.formatted}
          {Number.isFinite(data.change24h) && data.change24h !== 0 && data.formatted !== '—'
            ? ` (${isUp ? '+' : ''}${data.change24h.toFixed(2)}%)`
            : ''}
        </span>
      </div>

      {/* Top 2 Driving Headlines */}
      <div className="p-2.5 space-y-1.5">
        {headlines.length > 0 ? (
          headlines.map((art) => {
            const outlet = getOutletBadge(art.src);
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  onOpenArticle?.(art);
                  onMouseLeave();
                }}
                className="w-full text-left p-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--accent)]/60 transition-all group cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono text-[var(--ink-muted)] mb-1">
                  <span className="font-bold text-[var(--ink)]/90 truncate flex items-center gap-1">
                    <span>{outlet.flag}</span>
                    <span className="uppercase">{outlet.name}</span>
                  </span>
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    <Clock className="w-2.5 h-2.5 opacity-60" />
                    {formatTimeAgo(art.date)}
                  </span>
                </div>
                <p className="text-xs font-sans font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors line-clamp-2 leading-snug">
                  {art.title}
                </p>
                <div className="mt-1 inline-flex items-center gap-1 text-[9.5px] font-mono font-bold text-[var(--accent)]">
                  <BookOpen className="w-2.5 h-2.5" />
                  <span>OPEN IN READER →</span>
                </div>
              </button>
            );
          })
        ) : (
          <div className="px-2 py-3 text-center text-[11px] font-mono text-[var(--ink-muted)]">
            No breaking headline matches for {data.name} in the active wire yet. Click below to search all dispatches.
          </div>
        )}
      </div>

      {/* Footer Quick Filter / Quote Link */}
      <div className="px-3 py-2 border-t border-[var(--border)] bg-black/5 dark:bg-white/[0.02] flex items-center justify-between gap-2">
        {onFilterSymbol && (
          <button
            type="button"
            onClick={() => {
              onFilterSymbol(data.filterSymbol);
              onMouseLeave();
            }}
            className="text-[10px] font-mono font-bold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Filter className="w-3 h-3" />
            <span>FILTER FEED BY {data.filterSymbol}</span>
          </button>
        )}

        {data.externalUrl && (
          <a
            href={data.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] font-mono font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] inline-flex items-center gap-1 ml-auto"
          >
            <span>CHART</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </a>
        )}
      </div>
    </div>,
    document.body
  );
}
