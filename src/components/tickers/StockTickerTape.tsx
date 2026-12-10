import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { Article, TapeQuote } from '../../types';
import { INITIAL_TAPE_QUOTES, INITIAL_CRYPTO_TAPE_QUOTES } from '../../config/assets';
import {
  TickerMoverPopover,
  HoveredTickerData,
  findTopHeadlinesForAsset,
} from './TickerMoverPopover';

interface StockTickerTapeProps {
  isDark: boolean;
  market?: 'world' | 'crypto';
  activeQuery?: string;
  marketQuotes?: Record<string, { price: number; change24h: number; formatted: string }>;
  articles?: Article[];
  onOpenArticle?: (article: Article) => void;
  onSelectSymbol?: (symbol: string) => void;
}

function getFilterSymbol(q: TapeQuote): string {
  if (q.id === 'OIL_CRUDE') return 'OIL';
  if (q.ticker === 'XAU') return 'GOLD';
  if (q.ticker === 'XAG') return 'SILVER';
  return q.ticker;
}

export const StockTickerTape = memo(function StockTickerTape({
  isDark,
  market = 'world',
  activeQuery = '',
  marketQuotes,
  articles = [],
  onOpenArticle,
  onSelectSymbol,
}: StockTickerTapeProps) {
  const [quotes, setQuotes] = useState<TapeQuote[]>(() =>
    market === 'crypto' ? INITIAL_CRYPTO_TAPE_QUOTES : INITIAL_TAPE_QUOTES
  );
  // A finger on the tape stops it at once, so the tap lands on the asset that
  // was under the finger instead of one that slid past during the tap.
  const [touchPaused, setTouchPaused] = useState(false);

  const [hoveredTicker, setHoveredTicker] = useState<HoveredTickerData | null>(null);
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearHoverTimers = () => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearHoverTimers();
  }, []);

  // Swap the asset list on a mode switch, then merge the centralized quotes on
  // every update. Both jobs live in one effect so a mode switch can never leave
  // the tape stuck on "—" until the next price tick.
  useEffect(() => {
    const base = market === 'crypto' ? INITIAL_CRYPTO_TAPE_QUOTES : INITIAL_TAPE_QUOTES;
    setQuotes(prev => {
      const sameList = prev.length === base.length && prev[0]?.id === base[0]?.id;
      return (sameList ? prev : base).map(item => {
        const match = marketQuotes?.[item.id] || marketQuotes?.[item.ticker];
        if (!match) return item;
        return {
          ...item,
          price: match.price ?? item.price,
          change24h: Number.isFinite(match.change24h)
            ? match.change24h
            : (item.price > 0 && Number.isFinite(item.change24h) ? item.change24h : Number.NaN),
          formatted: match.formatted ?? item.formatted
        };
      });
    });
  }, [market, marketQuotes]);

  const handleQuoteEnter = (q: TapeQuote, el: HTMLElement) => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: hover)').matches) {
      return;
    }
    clearHoverTimers();
    const rect = el.getBoundingClientRect();
    const filterSym = getFilterSymbol(q);
    hoverOpenTimerRef.current = window.setTimeout(() => {
      setHoveredTicker({
        symbol: q.ticker,
        filterSymbol: filterSym,
        name: q.name,
        formatted: q.formatted,
        change24h: q.change24h,
        rect,
        placement: 'above',
        externalUrl: q.url,
      });
    }, 150);
  };

  const handleQuoteLeave = () => {
    clearHoverTimers();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredTicker(null);
    }, 240);
  };

  const hoveredHeadlines = useMemo(
    () => (hoveredTicker ? findTopHeadlinesForAsset(hoveredTicker.filterSymbol, articles, 2) : []),
    [hoveredTicker?.filterSymbol, articles]
  );

  const cleanActive = activeQuery.trim().replace(/^\$/, '').toLowerCase();

  const renderStrip = (copyKey: string) => (
    <div key={copyKey} className="flex items-center shrink-0">
      {quotes.map((q) => {
        const hasQuote = q.price > 0;
        const hasChange = hasQuote && Number.isFinite(q.change24h);
        const isUp = hasChange && q.change24h >= 0;
        const isBigMover = hasQuote && hasChange && Math.abs(q.change24h) >= 2;
        const filterSym = getFilterSymbol(q);
        const isSelected = cleanActive === filterSym.toLowerCase();
        return (
          <button
            key={`${copyKey}-${q.id}`}
            type="button"
            onClick={() => {
              clearHoverTimers();
              setHoveredTicker(null);
              onSelectSymbol?.(filterSym);
            }}
            onMouseEnter={(e) => handleQuoteEnter(q, e.currentTarget)}
            onMouseLeave={handleQuoteLeave}
            title={
              isSelected
                ? `Filtering by ${q.name} — tap again to clear`
                : `Tap to filter the news by ${q.name}`
            }
            className={`flex items-center gap-2.5 px-5 h-[48px] border-r transition-colors whitespace-nowrap select-none cursor-pointer ${
              isSelected ? 'ring-1 ring-inset ring-[var(--accent)]' : ''
            } ${
              isDark
                ? 'border-white/10 hover:bg-white/5 text-slate-100'
                : 'border-slate-200 hover:bg-slate-100 text-slate-900'
            }`}
          >
            {isBigMover && hasQuote && (
              <span
                className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                  isUp ? 'bg-emerald-400' : 'bg-rose-500'
                }`}
              />
            )}
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-mono font-bold text-white shrink-0 shadow-sm"
              style={{ backgroundColor: q.color }}
            >
              {q.badge}
            </span>
            <span className="font-sans font-bold text-xs tracking-tight">
              {q.name}
            </span>
            <span className={`font-mono text-[11px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {hasQuote ? q.formatted : '—'}
            </span>
            {hasQuote && hasChange && (
              <span
                className={`font-mono text-[11px] font-bold flex items-center gap-0.5 ${
                  isUp ? 'text-emerald-400' : 'text-rose-500'
                }`}
              >
                <span>{isUp ? '▲' : '▼'}</span>
                <span>{isUp ? '+' : ''}{q.change24h.toFixed(2)}%</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div
        className="stock-tape no-scrollbar w-full h-[48px] flex items-center relative"
        style={{ minHeight: '48px', height: '48px' }}
        onTouchStart={() => setTouchPaused(true)}
        onTouchEnd={() => setTouchPaused(false)}
        onTouchCancel={() => setTouchPaused(false)}
      >
        <div
          className="stock-marquee-track"
          style={hoveredTicker || touchPaused ? { animationPlayState: 'paused' } : undefined}
        >
          {renderStrip('copy-a')}
          {renderStrip('copy-b')}
        </div>
      </div>

      <TickerMoverPopover
        data={hoveredTicker}
        headlines={hoveredHeadlines}
        onMouseEnter={clearHoverTimers}
        onMouseLeave={handleQuoteLeave}
        onOpenArticle={onOpenArticle}
        onFilterSymbol={onSelectSymbol}
      />
    </>
  );
});
