import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { Article, TickerToken } from '../../types';
import { DEFAULT_TOKENS } from '../../config/assets';
import {
  TickerMoverPopover,
  HoveredTickerData,
  findTopHeadlinesForAsset,
} from './TickerMoverPopover';

import { watchPrices, marketStatus, type Board } from '../../utils/marketStream';

interface LiveTickerProps {
  activeQuery?: string;
  articles?: Article[];
  onSelectSymbol?: (symbol: string) => void;
  onOpenArticle?: (article: Article) => void;
  onBatchPriceTick?: (updates: Record<string, { price: number; change?: number; formatted: string; at: number }>) => void;
}

function formatCryptoPrice(rawPrice: number): string {
  return rawPrice >= 1000
    ? `$${rawPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : rawPrice >= 1
      ? `$${rawPrice.toFixed(2)}`
      : `$${rawPrice.toFixed(4)}`;
}

export const LiveTicker = memo(function LiveTicker({
  activeQuery = '',
  articles = [],
  onSelectSymbol,
  onOpenArticle,
  onBatchPriceTick,
}: LiveTickerProps) {
  const [tokens, setTokens] = useState<Record<string, TickerToken>>(DEFAULT_TOKENS);
  const [hoveredTicker, setHoveredTicker] = useState<HoveredTickerData | null>(null);
  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const onBatchRef = useRef(onBatchPriceTick);
  onBatchRef.current = onBatchPriceTick;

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

  const handlePillEnter = (t: TickerToken, el: HTMLElement) => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: hover)').matches) {
      return;
    }
    clearHoverTimers();
    const rect = el.getBoundingClientRect();
    hoverOpenTimerRef.current = window.setTimeout(() => {
      setHoveredTicker({
        symbol: t.symbol,
        filterSymbol: t.symbol,
        name: t.name,
        formatted: t.formatted,
        change24h: t.change24h,
        rect,
        placement: 'below',
      });
    }, 130);
  };

  const handlePillLeave = () => {
    clearHoverTimers();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredTicker(null);
    }, 220);
  };

  const hoveredHeadlines = useMemo(
    () => (hoveredTicker ? findTopHeadlinesForAsset(hoveredTicker.symbol, articles, 2) : []),
    [hoveredTicker?.symbol, articles]
  );

  const [board, setBoard] = useState<Board>({});
  useEffect(() => {
    const sent:Record<string,number> = {};
    let lastBatch=0;
    return watchPrices(next=>{
      setBoard(next);
      const updates:Record<string,{price:number;change?:number;formatted:string;at:number}> = {};
      for(const [symbol,tick] of Object.entries(next)){
        if(sent[symbol]===tick.at || marketStatus(tick)==='Stale') continue;
        updates[symbol]={...tick,formatted:formatCryptoPrice(tick.price)};
      }
      if(Date.now()-lastBatch>=5000 && Object.keys(updates).length){
        lastBatch=Date.now();
        for(const [symbol,tick] of Object.entries(updates)) sent[symbol]=tick.at;
        onBatchRef.current?.(updates);
      }
      setTokens(prev=>{
        const out={...prev};
        for(const [id,token] of Object.entries(prev)){
          const tick=next[token.symbol];
          if(!tick) continue;
          const diff=token.price ? tick.price-token.price : 0;
          out[id]={...token,price:tick.price,formatted:formatCryptoPrice(tick.price),
            changeKnown:tick.change!==undefined,change24h:tick.change??Number.NaN,
            flash:diff>0?'up':diff<0?'down':null};
        }
        return out;
      });
    });
  }, []);

  const cleanActive = activeQuery.trim().replace(/^\$/, '').toLowerCase();

  return (
    <>
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1">
        {(Object.values(tokens) as TickerToken[]).map((t) => {
          const tick = board[t.symbol];
          const status = marketStatus(tick);
          const hasQuote = t.price > 0 && status !== 'Stale';
          const hasChange = t.changeKnown === true;
          const isUp = t.change24h >= 0;
          const isBigMover = hasQuote && hasChange && Math.abs(t.change24h) >= 2;
          const isSelected = cleanActive === t.symbol.toLowerCase();
          return (
            <button
              type="button"
              key={t.symbol}
              onClick={() => {
                clearHoverTimers();
                setHoveredTicker(null);
                onSelectSymbol?.(t.symbol);
              }}
              onMouseEnter={(e) => hasQuote && handlePillEnter(t, e.currentTarget)}
              onMouseLeave={handlePillLeave}
              title={
                !hasQuote
                  ? `${t.symbol} — waiting for a live quote`
                  : isSelected
                    ? `Filtering by ${t.symbol} — click again to clear`
                    : isBigMover
                      ? `Big Mover (${isUp ? '+' : ''}${t.change24h.toFixed(2)}%) — hover for driving headlines or click to filter`
                      : `Hover for ${t.symbol} headlines or click to filter news`
              }
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 min-h-10 rounded-md border text-xs font-mono shrink-0 transition-all cursor-pointer active:scale-95 ${
                isSelected
                  ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--ink)] ring-1 ring-[var(--accent)] shadow-sm'
                  : t.flash === 'up'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                    : t.flash === 'down'
                      ? 'bg-rose-500/20 border-rose-500 text-rose-400'
                      : isBigMover
                        ? isUp
                          ? 'bg-emerald-500/10 border-emerald-500/45 hover:border-emerald-400 text-[var(--ink)] shadow-sm'
                          : 'bg-rose-500/10 border-rose-500/45 hover:border-rose-400 text-[var(--ink)] shadow-sm'
                        : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]/60 text-[var(--ink)]'
              }`}
            >
              {isBigMover && hasQuote && (
                <span
                  className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${
                    isUp ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                />
              )}
              <span className={`font-bold ${isSelected ? 'text-[var(--accent)]' : ''}`}>{t.symbol}</span>
              <span className="font-semibold">{hasQuote ? t.formatted : '—'}</span>
              <span className="quote-status" data-state={status} title={tick ? tick.source + ' · ' + new Date(tick.at).toLocaleTimeString() : 'Waiting for quotes'}>{status}</span>
              {hasQuote && hasChange && (
                <span
                  className={`text-[10px] font-bold flex items-center ${
                    isUp ? 'text-emerald-400' : 'text-rose-500'
                  }`}
                >
                  {isUp ? '▲' : '▼'}
                  {Math.abs(t.change24h).toFixed(2)}%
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
        onMouseLeave={handlePillLeave}
        onOpenArticle={onOpenArticle}
        onFilterSymbol={onSelectSymbol}
      />
    </>
  );
});
