import React, { memo, useState, useEffect, useRef, useMemo } from 'react';
import { Article, TickerToken } from '../../types';
import { DEFAULT_TOKENS } from '../../config/assets';
import {
  TickerMoverPopover,
  HoveredTickerData,
  findTopHeadlinesForAsset,
} from './TickerMoverPopover';

const PRODUCT_IDS = Object.keys(DEFAULT_TOKENS);

interface LiveTickerProps {
  activeQuery?: string;
  articles?: Article[];
  onSelectSymbol?: (symbol: string) => void;
  onOpenArticle?: (article: Article) => void;
  onBatchPriceTick?: (updates: Record<string, { price: number; change?: number; formatted: string }>) => void;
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

  // Buffer high-frequency Coinbase WS messages and flush cleanly in batches
  const uiPendingRef = useRef<Record<string, { price: number; open: number; change?: number; formatted: string; sym: string }>>({});
  const parentPendingRef = useRef<Record<string, { price: number; change?: number; formatted: string }>>({});
  const flashResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchInitial = async () => {
      try {
        const cgRes = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,dogecoin,ripple,near,cardano,binancecoin,avalanche-2,chainlink&vs_currencies=usd&include_24hr_change=true');
        if (cgRes.ok && !cancelled) {
          const cg = await cgRes.json();
          // `usd_24h_change` can be missing while `usd` is present. Missing means
          // unknown, not 0.00% — leave changeKnown false and send no change up.
          const num = (value: unknown): number | undefined =>
            typeof value === 'number' && Number.isFinite(value) ? value : undefined;
          const map: Record<string, { price?: number; change?: number }> = {
            'BTC-USD': { price: num(cg.bitcoin?.usd), change: num(cg.bitcoin?.usd_24h_change) },
            'ETH-USD': { price: num(cg.ethereum?.usd), change: num(cg.ethereum?.usd_24h_change) },
            'SOL-USD': { price: num(cg.solana?.usd), change: num(cg.solana?.usd_24h_change) },
            'DOGE-USD': { price: num(cg.dogecoin?.usd), change: num(cg.dogecoin?.usd_24h_change) },
            'XRP-USD': { price: num(cg.ripple?.usd), change: num(cg.ripple?.usd_24h_change) },
            'NEAR-USD': { price: num(cg.near?.usd), change: num(cg.near?.usd_24h_change) },
            'ADA-USD': { price: num(cg.cardano?.usd), change: num(cg.cardano?.usd_24h_change) },
          };

          const extraTapeMap: Record<string, { price?: number; change?: number }> = {
            BNB: { price: num(cg.binancecoin?.usd), change: num(cg.binancecoin?.usd_24h_change) },
            AVAX: { price: num(cg['avalanche-2']?.usd), change: num(cg['avalanche-2']?.usd_24h_change) },
            LINK: { price: num(cg.chainlink?.usd), change: num(cg.chainlink?.usd_24h_change) },
          };

          const parentUpdates: Record<string, { price: number; change?: number; formatted: string }> = {};
          setTokens(prev => {
            const next = { ...prev };
            for (const [id, val] of Object.entries(map)) {
              if (!val.price || !next[id]) continue;
              const formatted = formatCryptoPrice(val.price);
              const hasChange = typeof val.change === 'number';
              next[id] = {
                ...next[id],
                price: val.price,
                ...(hasChange ? { change24h: val.change as number, changeKnown: true } : {}),
                formatted,
              };
              parentUpdates[next[id].symbol] = hasChange
                ? { price: val.price, change: val.change, formatted }
                : { price: val.price, formatted };
            }
            return next;
          });
          for (const [sym, val] of Object.entries(extraTapeMap)) {
            if (!val.price) continue;
            const formatted = formatCryptoPrice(val.price);
            parentUpdates[sym] = typeof val.change === 'number'
              ? { price: val.price, change: val.change, formatted }
              : { price: val.price, formatted };
          }
          if (Object.keys(parentUpdates).length > 0 && !cancelled) {
            onBatchRef.current?.(parentUpdates);
          }
        }
      } catch {}

      const cbParentUpdates: Record<string, { price: number; change?: number; formatted: string }> = {};
      await Promise.allSettled(
        PRODUCT_IDS.map(async (id) => {
          try {
            const res = await fetch(`https://api.exchange.coinbase.com/products/${id}/ticker`);
            if (!res.ok || cancelled) return;
            const data = await res.json();
            if (data && data.price && !cancelled) {
              const rawPrice = parseFloat(data.price);
              const sym = id.split('-')[0];
              const formatted = formatCryptoPrice(rawPrice);
              // /ticker does not return open_24h. Without a real 24h open we must not
              // invent a 0.00% move — keep the last known change and send no change up.
              const rawOpen = parseFloat(data.open_24h);
              const hasOpen = Number.isFinite(rawOpen) && rawOpen > 0;
              setTokens(prev => {
                const current = prev[id];
                if (!current) return prev;
                const prevOpen = hasOpen ? rawOpen : current.open24h;
                const change = hasOpen && prevOpen > 0 ? ((rawPrice - prevOpen) / prevOpen) * 100 : current.change24h;
                return {
                  ...prev,
                  [id]: {
                    ...current,
                    price: rawPrice,
                    open24h: prevOpen,
                    change24h: change,
                    changeKnown: current.changeKnown === true || hasOpen,
                    formatted,
                  }
                };
              });
              cbParentUpdates[sym] = { price: rawPrice, change: hasOpen ? ((rawPrice - rawOpen) / rawOpen) * 100 : undefined, formatted };
            }
          } catch {}
        })
      );
      if (Object.keys(cbParentUpdates).length > 0 && !cancelled) {
        onBatchRef.current?.(cbParentUpdates);
      }
    };
    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimeout: number | null = null;
    let isDisposed = false;

    const connect = () => {
      if (isDisposed) return;
      try {
        ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');

        ws.onopen = () => {
          ws?.send(JSON.stringify({
            type: 'subscribe',
            product_ids: PRODUCT_IDS,
            channels: ['ticker']
          }));
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'ticker' && data.product_id && data.price) {
              const productId = data.product_id as string;
              const rawPrice = parseFloat(data.price);
              const rawOpen = parseFloat(data.open_24h);
              const hasOpen = Number.isFinite(rawOpen) && rawOpen > 0;
              const change = hasOpen ? ((rawPrice - rawOpen) / rawOpen) * 100 : undefined;
              const sym = productId.split('-')[0];
              const formatted = formatCryptoPrice(rawPrice);

              uiPendingRef.current[productId] = { price: rawPrice, open: hasOpen ? rawOpen : 0, change, formatted, sym };
              parentPendingRef.current[sym] = { price: rawPrice, change, formatted };
            }
          } catch {}
        };

        ws.onclose = () => {
          if (!isDisposed) {
            reconnectTimeout = window.setTimeout(connect, 3000);
          }
        };

        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        if (!isDisposed) {
          reconnectTimeout = window.setTimeout(connect, 3000);
        }
      }
    };

    connect();

    // Flush ticker UI at most every 1.5s (and skip when tab is hidden)
    const uiInterval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const updates = uiPendingRef.current;
      const keys = Object.keys(updates);
      if (keys.length === 0) return;
      uiPendingRef.current = {};

      let anyFlash = false;
      setTokens(cur => {
        const next = { ...cur };
        for (const productId of keys) {
          const u = updates[productId];
          const prevPrice = cur[productId]?.price ?? u.price;
          const flash = u.price > prevPrice ? 'up' : u.price < prevPrice ? 'down' : null;
          if (flash) anyFlash = true;
          const prevToken = cur[productId];
          next[productId] = {
            symbol: u.sym,
            name: productId,
            price: u.price,
            open24h: u.open > 0 ? u.open : (prevToken?.open24h ?? 0),
            change24h: u.change ?? prevToken?.change24h ?? 0,
            changeKnown: prevToken?.changeKnown === true || u.change !== undefined,
            flash,
            formatted: u.formatted,
          };
        }
        return next;
      });

      if (anyFlash) {
        if (flashResetTimerRef.current !== null) {
          window.clearTimeout(flashResetTimerRef.current);
        }
        flashResetTimerRef.current = window.setTimeout(() => {
          flashResetTimerRef.current = null;
          setTokens(cur => {
            let changed = false;
            const next = { ...cur };
            for (const key of Object.keys(next)) {
              if (next[key].flash !== null) {
                changed = true;
                next[key] = { ...next[key], flash: null };
              }
            }
            return changed ? next : cur;
          });
        }, 450);
      }
    }, 1500);

    // Flush the very first WS batch quickly (1.5s) so bottom tape & Markets rail
    // don't stay blank on "—", then throttle parent updates every 6s to avoid churn.
    let hasFlushedParentOnce = false;
    const flushParentBatch = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const batch = parentPendingRef.current;
      if (Object.keys(batch).length === 0) return;
      parentPendingRef.current = {};
      hasFlushedParentOnce = true;
      onBatchRef.current?.(batch);
    };

    const initialParentTimer = window.setTimeout(() => {
      if (!hasFlushedParentOnce) flushParentBatch();
    }, 1500);

    const parentInterval = window.setInterval(flushParentBatch, 6000);

    return () => {
      isDisposed = true;
      if (reconnectTimeout !== null) window.clearTimeout(reconnectTimeout);
      if (flashResetTimerRef.current !== null) window.clearTimeout(flashResetTimerRef.current);
      window.clearTimeout(initialParentTimer);
      window.clearInterval(uiInterval);
      window.clearInterval(parentInterval);
      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.close();
      }
    };
  }, []);

  const cleanActive = activeQuery.trim().replace(/^\$/, '').toLowerCase();

  return (
    <>
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1">
        {(Object.values(tokens) as TickerToken[]).map((t) => {
          const hasQuote = t.price > 0;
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
              onMouseEnter={(e) => handlePillEnter(t, e.currentTarget)}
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
