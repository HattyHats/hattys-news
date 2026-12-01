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
  const flashTimerRef = useRef<number | null>(null);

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
        if (q && (baseCommoditiesRef.current[k]?.price !== q.price || baseCommoditiesRef.current[k]?.change24h !== q.change24h)) {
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
        if (q && (baseStocksRef.current[k]?.price !== q.price || baseStocksRef.current[k]?.change24h !== q.change24h)) {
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

  // Subtle anchored live micro-tick pulse bounded within ±0.25% of synced quote
  useEffect(() => {
    const cKeys = Object.keys(DEFAULT_COMMODITIES);
    const sKeys = Object.keys(DEFAULT_STOCKS);

    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      // Tick Commodities
      const targetC = cKeys[Math.floor(Math.random() * cKeys.length)];
      setCommodities(prev => {
        const item = prev[targetC];
        if (!item) return prev;
        const base = baseCommoditiesRef.current[targetC] || {
          price: DEFAULT_COMMODITIES[targetC].price,
          change24h: DEFAULT_COMMODITIES[targetC].change24h,
        };
        const deltaPct = (Math.random() - 0.5) * 0.0014;
        const rawPrice = item.price * (1 + deltaPct);
        const minP = base.price * 0.9975;
        const maxP = base.price * 1.0025;
        const newPrice = Math.min(maxP, Math.max(minP, rawPrice));
        const flash: 'up' | 'down' = newPrice >= item.price ? 'up' : 'down';
        const driftFromBase = ((newPrice - base.price) / Math.max(base.price, 0.01)) * 100;
        const newChange = base.change24h + driftFromBase;

        let formatted = '';
        if (item.symbol === 'GOLD') {
          formatted = `$${newPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        } else if (item.symbol === 'NATGAS' || item.symbol === 'NAT GAS' || item.symbol === 'COPPER') {
          formatted = `$${newPrice.toFixed(3)}`;
        } else {
          formatted = `$${newPrice.toFixed(2)}`;
        }

        return {
          ...prev,
          [targetC]: { ...item, price: newPrice, change24h: newChange, formatted, flash }
        };
      });

      // Tick Stocks
      const targetS = sKeys[Math.floor(Math.random() * sKeys.length)];
      setStocks(prev => {
        const item = prev[targetS];
        if (!item) return prev;
        const base = baseStocksRef.current[targetS] || {
          price: DEFAULT_STOCKS[targetS].price,
          change24h: DEFAULT_STOCKS[targetS].change24h,
        };
        const deltaPct = (Math.random() - 0.5) * 0.0012;
        const rawPrice = item.price * (1 + deltaPct);
        const minP = base.price * 0.9975;
        const maxP = base.price * 1.0025;
        const newPrice = Math.min(maxP, Math.max(minP, rawPrice));
        const flash: 'up' | 'down' = newPrice >= item.price ? 'up' : 'down';
        const driftFromBase = ((newPrice - base.price) / Math.max(base.price, 0.01)) * 100;
        const newChange = base.change24h + driftFromBase;
        const formatted = `$${newPrice.toFixed(2)}`;

        return {
          ...prev,
          [targetS]: { ...item, price: newPrice, change24h: newChange, formatted, flash }
        };
      });

      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        flashTimerRef.current = null;
        setCommodities(prev => {
          if (!prev[targetC] || prev[targetC].flash === null) return prev;
          return { ...prev, [targetC]: { ...prev[targetC], flash: null } };
        });
        setStocks(prev => {
          if (!prev[targetS] || prev[targetS].flash === null) return prev;
          return { ...prev, [targetS]: { ...prev[targetS], flash: null } };
        });
      }, 450);
    }, 3000);

    return () => {
      window.clearInterval(interval);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const activeItems = tickerView === 'commodities' 
    ? (Object.values(commodities) as CommodityItem[])
    : (Object.values(stocks) as CommodityItem[]);

  return (
    <div className="w-full flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-1">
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
            title="Show Live Commodities & Energy"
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
            title="Show Live Stocks & Indices"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${tickerView === 'stocks' ? 'bg-blue-500' : 'bg-gray-400'} shrink-0`} />
            STOCKS
          </button>
        </div>
      )}

      {/* Stream of Live Assets with Flash Indicators & "Why It's Moving" Popover */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {activeItems.map((item) => {
          const filterSym = getFilterSymbolForAsset(item);
          const cleanActive = activeQuery.trim().replace(/^\$/, '').toLowerCase();
          const isSelected = cleanActive === filterSym.toLowerCase();
          const isUp = item.change24h >= 0;
          const isBigMover = Math.abs(item.change24h) >= 2;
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
                isSelected
                  ? `Filtering by ${item.name} — click again to clear`
                  : isBigMover
                    ? `Big Mover (${isUp ? '+' : ''}${item.change24h.toFixed(2)}%) — hover for driving headlines or click to filter`
                    : `Hover for ${item.name} headlines or click to filter news`
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-xs transition-all duration-200 shrink-0 cursor-pointer active:scale-95 ${
                isSelected
                  ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--ink)] ring-1 ring-[var(--accent)] shadow-sm'
                  : item.flash === 'up'
                    ? 'bg-emerald-500/25 border-emerald-500/60 text-emerald-400'
                    : item.flash === 'down'
                      ? 'bg-rose-500/25 border-rose-500/60 text-rose-400'
                      : isBigMover
                        ? isUp
                          ? 'bg-emerald-500/10 border-emerald-500/45 hover:border-emerald-400 text-[var(--ink)] shadow-sm'
                          : 'bg-rose-500/10 border-rose-500/45 hover:border-rose-400 text-[var(--ink)] shadow-sm'
                        : 'bg-[var(--surface-solid)] border-[var(--border)] text-[var(--ink)] hover:border-[var(--accent)] shadow-sm'
              }`}
            >
              {isBigMover && (
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                    isUp ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                />
              )}
              <span className={`font-bold text-[11px] ${isSelected ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}`}>{item.symbol}</span>
              <span className="font-semibold text-[var(--ink)] tracking-tight">{item.formatted}</span>
              <span className={`text-[10px] font-bold flex items-center gap-0.5 ${
                isUp ? 'text-emerald-500 dark:text-green-400' : 'text-rose-500 dark:text-red-400'
              }`}>
                {isUp ? '▲' : '▼'}{Math.abs(item.change24h).toFixed(2)}%
              </span>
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
