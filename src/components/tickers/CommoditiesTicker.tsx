import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { Article, CommodityItem } from '../../types';
import { DEFAULT_COMMODITIES, DEFAULT_STOCKS } from '../../config/assets';
import {
  TickerMoverPopover,
  HoveredTickerData,
  findTopHeadlinesForAsset,
} from './TickerMoverPopover';

interface CommoditiesTickerProps {
  marketQuotes?: Record<string, { price: number; change24h: number; formatted: string }>;
  activeQuery?: string;
  articles?: Article[];
  onSelectSymbol?: (symbol: string) => void;
  onOpenArticle?: (article: Article) => void;
  externalTab?: 'commodities' | 'stocks';
}

function getFilterSymbolForAsset(item: CommodityItem): string {
  if (item.symbol === 'WTI' || item.symbol === 'BRENT') return 'OIL';
  return item.symbol;
}

export const CommoditiesTicker = memo(function CommoditiesTicker({
  marketQuotes,
  activeQuery = '',
  articles = [],
  onSelectSymbol,
  onOpenArticle,
  externalTab,
}: CommoditiesTickerProps) {
  const [internalView, setInternalView] = useState<'commodities' | 'stocks'>('commodities');
  const tickerView = externalTab || internalView;
  const [commodities, setCommodities] = useState<Record<string, CommodityItem>>(DEFAULT_COMMODITIES);
  const [stocks, setStocks] = useState<Record<string, CommodityItem>>(DEFAULT_STOCKS);
  const [hoveredTicker, setHoveredTicker] = useState<HoveredTickerData | null>(null);
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const baseCommoditiesRef = useRef<Record<string, { price: number; change24h: number }>>({});
  const baseStocksRef = useRef<Record<string, { price: number; change24h: number }>>({});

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
    const closeOnScroll = () => setHoveredTicker(null);
    window.addEventListener('scroll', closeOnScroll, { passive: true });
    return () => {
      clearHoverTimers();
      window.removeEventListener('scroll', closeOnScroll);
    };
  }, []);

  const handleItemEnter = (item: CommodityItem, el: HTMLElement) => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: hover)').matches) {
      return;
    }
    clearHoverTimers();
    const rect = el.getBoundingClientRect();
    const filterSym = getFilterSymbolForAsset(item);
    hoverOpenTimerRef.current = window.setTimeout(() => {
      setHoveredTicker({
        symbol: item.symbol,
        filterSymbol: filterSym,
        name: item.name,
        formatted: item.formatted,
        change24h: item.change24h,
        rect,
        placement: 'below',
      });
    }, 130);
  };

  const handleItemLeave = () => {
    clearHoverTimers();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredTicker(null);
    }, 220);
  };

  const hoveredHeadlines = useMemo(
    () => (hoveredTicker ? findTopHeadlinesForAsset(hoveredTicker.filterSymbol, articles, 2) : []),
    [hoveredTicker?.filterSymbol, articles]
  );

  // Sync quotes when parent App passes updated centralized quotes
  useEffect(() => {
    if (!marketQuotes) return;

    setCommodities(prev => {
      let changed = false;
      const updated = { ...prev };
      for (const [k, item] of Object.entries(prev) as [string, CommodityItem][]) {
        const q = marketQuotes[k] || marketQuotes[item.ticker] || marketQuotes[item.symbol];
        if (q && (baseCommoditiesRef.current[k]?.price !== q.price || !Object.is(baseCommoditiesRef.current[k]?.change24h, q.change24h))) {
          changed = true;
          baseCommoditiesRef.current[k] = { price: q.price, change24h: q.change24h };
          updated[k] = {
            ...item,
            price: q.price,
            change24h: q.change24h,
            formatted: q.formatted
          };
        }
      }
      return changed ? updated : prev;
    });

    setStocks(prev => {
      let changed = false;
      const updated = { ...prev };
      for (const [k, item] of Object.entries(prev) as [string, CommodityItem][]) {
        const q = marketQuotes[k] || marketQuotes[item.ticker] || marketQuotes[item.symbol];
        if (q && (baseStocksRef.current[k]?.price !== q.price || !Object.is(baseStocksRef.current[k]?.change24h, q.change24h))) {
          changed = true;
          baseStocksRef.current[k] = { price: q.price, change24h: q.change24h };
          updated[k] = {
            ...item,
            price: q.price,
            change24h: q.change24h,
            formatted: q.formatted
          };
        }
      }
      return changed ? updated : prev;
    });
  }, [marketQuotes]);

  const activeItems = tickerView === 'commodities' 
    ? (Object.values(commodities) as CommodityItem[])
    : (Object.values(stocks) as CommodityItem[]);

  return (
    <div className="w-full flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-1">
      <span className="quote-status shrink-0" title="Stocks and commodities are delayed">Delayed</span>
      {/* Switcher Badge: Only shown when not controlled by unified parent bar */}
      {!externalTab && (
        <div className="flex items-center gap-1 bg-black/20 p-0.5 rounded-lg border border-[var(--border)] shrink-0 font-mono text-[10px]">
          <button
            onClick={() => setInternalView('commodities')}
            className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tickerView === 'commodities'
                ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40 shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Show Commodities & Energy (delayed quotes)"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${tickerView === 'commodities' ? 'bg-amber-500' : 'bg-gray-400'} shrink-0`} />
            COMMODITIES
          </button>
          <button
            onClick={() => setInternalView('stocks')}
            className={`px-2 py-0.5 rounded font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              tickerView === 'stocks'
                ? 'bg-blue-500/20 text-blue-500 border border-blue-500/40 shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Show Stocks & Indices (delayed quotes)"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${tickerView === 'stocks' ? 'bg-blue-500' : 'bg-gray-400'} shrink-0`} />
            STOCKS
          </button>
        </div>
      )}

      {/* Stream of Assets with Flash Indicators & "Why It's Moving" Popover */}
      <div className="flex items-center gap-1 shrink-0">
        {activeItems.map((item) => {
          const filterSym = getFilterSymbolForAsset(item);
          const cleanActive = activeQuery.trim().replace(/^\$/, '').toLowerCase();
          const isSelected = cleanActive === filterSym.toLowerCase();
          const hasQuote = item.price > 0;
          const hasChange = hasQuote && Number.isFinite(item.change24h);
          const isUp = hasChange && item.change24h >= 0;
          const isBigMover = hasQuote && hasChange && Math.abs(item.change24h) >= 2;
          return (
            <button
              type="button"
              key={item.symbol}
              onClick={() => {
                clearHoverTimers();
                setHoveredTicker(null);
                onSelectSymbol?.(filterSym);
              }}
              onMouseEnter={(e) => handleItemEnter(item, e.currentTarget)}
              onMouseLeave={handleItemLeave}
              title={
                !hasQuote
                  ? `${item.name} — waiting for a quote`
                  : isSelected
                    ? `Filtering by ${item.name} — click again to clear`
                    : isBigMover
                      ? `Big Mover (${isUp ? '+' : ''}${item.change24h.toFixed(2)}%) — hover for driving headlines or click to filter`
                      : `Hover for ${item.name} headlines or click to filter news`
              }
              className={`flex items-center gap-1 px-1.5 py-1 rounded-lg border font-mono text-[11.5px] transition-all duration-200 shrink-0 cursor-pointer active:scale-95 ${
                isSelected
                  ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--ink)] ring-1 ring-[var(--accent)] shadow-sm'
                  : isBigMover
                    ? isUp
                      ? 'bg-emerald-500/10 border-emerald-500/45 hover:border-emerald-400 text-[var(--ink)] shadow-sm'
                      : 'bg-rose-500/10 border-rose-500/45 hover:border-rose-400 text-[var(--ink)] shadow-sm'
                    : 'bg-[var(--surface-solid)] border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] shadow-sm'
              }`}
            >
              {isBigMover && hasQuote && (
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                    isUp ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                />
              )}
              <span className={`font-bold text-[11px] ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}`}>{item.symbol}</span>
              <span className="font-semibold text-[var(--ink)] tracking-tight">{hasQuote ? item.formatted : '—'}</span>
              {hasQuote && hasChange && (
                <span className={`text-[10px] font-bold flex items-center gap-0.5 ${
                  isUp ? 'text-emerald-500 dark:text-green-400' : 'text-rose-500 dark:text-red-400'
                }`}>
                  {isUp ? '▲' : '▼'}{Math.abs(item.change24h).toFixed(2)}%
                </span>
              )}
            </button>
          );
        })}
      </div>

      <TickerMoverPopover
        data={hoveredTicker}
        headlines={hoveredHeadlines}
        onMouseEnter={clearHoverTimers}
        onMouseLeave={handleItemLeave}
        onOpenArticle={onOpenArticle}
        onFilterSymbol={onSelectSymbol}
      />
    </div>
  );
});
