import React, { useState, useRef, useEffect } from 'react';
import {
  Bookmark,
  Zap,
  ChevronUp,
  ChevronDown,
  LayoutGrid,
  List,
  Star,
  Crosshair,
  Play,
  Globe,
  Eye,
  Check,
  Layers,
  X,
  Flame,
  Pin,
} from 'lucide-react';
import { CategoryConfig, AppMode, Article, ViewLayoutMode, WorldRegionId, TrendingTopic } from '../../types';
import { WORLD_REGIONS } from '../../config/feeds';

export interface PinnedFilterShortcut {
  key: string;
  type: 'topic' | 'region' | 'trending';
  id: string;
  label: string;
  icon?: string;
}

const PINNED_SHORTCUTS_STORAGE_PREFIX = 'hattys_pinned_shortcuts_v1_';

function loadPinnedShortcuts(mode: AppMode): PinnedFilterShortcut[] {
  try {
    const raw = localStorage.getItem(`${PINNED_SHORTCUTS_STORAGE_PREFIX}${mode}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 5);
      }
    }
  } catch {}
  return mode === 'world'
    ? [
        { key: 'topic:geopolitics', type: 'topic', id: 'geopolitics', label: 'GEOPOLITICS', icon: '⚔️' },
        { key: 'region:blindspot', type: 'region', id: 'blindspot', label: 'BLINDSPOT', icon: '👁️' },
      ]
    : [
        { key: 'topic:bitcoin', type: 'topic', id: 'bitcoin', label: 'BITCOIN', icon: '₿' },
        { key: 'topic:defi', type: 'topic', id: 'defi', label: 'DEFI', icon: '🏦' },
      ];
}

interface FilterTabsProps {
  categories: CategoryConfig[];
  categoryCounts: Record<string, number>;
  activeFilter: string;
  activeRegion?: WorldRegionId;
  regionCounts?: Record<string, number>;
  hottestRegionId?: WorldRegionId | null;
  regionRecentCounts?: Record<string, number>;
  trendingTopics?: TrendingTopic[];
  activeQuery?: string;
  radarMatchCount: number;
  radarTermsCount: number;
  savedArticles: Article[];
  readHistoryCount?: number;
  showBrief: boolean;
  signalOnly: boolean;
  hiddenFluffCount: number;
  groupDuplicates?: boolean;
  hiddenDuplicateCount?: number;
  mode: AppMode;
  viewMode: ViewLayoutMode;
  onSetFilter: (filterId: string) => void;
  onSetRegion?: (regionId: WorldRegionId) => void;
  onSelectTrendingTopic?: (term: string) => void;
  onToggleBrief: () => void;
  onToggleViewMode: () => void;
  onToggleSignalOnly: () => void;
  onToggleGroupDuplicates?: () => void;
  onPlaySavedQueue?: () => void;
}

function ChipButton({ className = '', outerClassName = '', children, type = 'button', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { outerClassName?: string }) {
  return (
    <button
      type={type}
      {...props}
      className={`flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center ${outerClassName}`}
    >
      <span className={`fp flex !min-h-8 h-8 items-center justify-center sm:!min-h-10 sm:h-10 ${className}`}>
        {children}
      </span>
    </button>
  );
}

export function FilterTabs({
  categories,
  categoryCounts,
  activeFilter,
  activeRegion = 'all',
  regionCounts = {},
  hottestRegionId = null,
  regionRecentCounts = {},
  trendingTopics = [],
  activeQuery = '',
  radarMatchCount,
  radarTermsCount,
  savedArticles,
  readHistoryCount = 0,
  showBrief,
  signalOnly,
  hiddenFluffCount,
  groupDuplicates = true,
  hiddenDuplicateCount = 0,
  mode,
  viewMode,
  onSetFilter,
  onSetRegion,
  onSelectTrendingTopic,
  onToggleBrief,
  onToggleViewMode,
  onToggleSignalOnly,
  onToggleGroupDuplicates,
  onPlaySavedQueue,
}: FilterTabsProps) {
  const [openMenu, setOpenMenu] = useState<'topic' | 'region' | 'trending' | null>(null);
  const [pinnedShortcuts, setPinnedShortcuts] = useState<PinnedFilterShortcut[]>(() =>
    loadPinnedShortcuts(mode)
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const leftRowRef = useRef<HTMLDivElement>(null);
  const [stripOverflow, setStripOverflow] = useState(false);

  useEffect(() => {
    setPinnedShortcuts(loadPinnedShortcuts(mode));
  }, [mode]);

  const togglePinShortcut = (shortcut: PinnedFilterShortcut, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedShortcuts((prev) => {
      const exists = prev.some((s) => s.key === shortcut.key);
      const next = exists
        ? prev.filter((s) => s.key !== shortcut.key)
        : [...prev, shortcut].slice(-5);
      try {
        localStorage.setItem(`${PINNED_SHORTCUTS_STORAGE_PREFIX}${mode}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Close dropdown menus when clicking outside or pressing Escape
  useEffect(() => {
    if (!openMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  // Close menus when switching Crypto <-> World mode
  useEffect(() => {
    setOpenMenu(null);
  }, [mode]);

  // Show the right soft edge only while the row hides filters past its edge.
  useEffect(() => {
    const el = leftRowRef.current;
    if (!el) return;

    const measure = () => {
      const rowRect = el.getBoundingClientRect();
      const contentRight = Array.from(el.children).reduce((max, child) => {
        if (child.hasAttribute('data-strip-fade')) return max;
        return Math.max(max, child.getBoundingClientRect().right);
      }, rowRect.left);
      const next = contentRight - rowRect.left > el.clientWidth + 1;
      setStripOverflow((prev) => (prev === next ? prev : next));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    Array.from(el.children).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [mode, activeFilter, activeRegion, pinnedShortcuts.length, openMenu, activeQuery, showBrief, signalOnly, groupDuplicates]);

  const activeCategoryObj =
    categories.find((c) => c.id === activeFilter) || categories[0] || { id: 'all', label: 'ALL', icon: '⚡', badgeClass: '' };
  const isTopicFiltered =
    activeFilter !== 'all' &&
    activeFilter !== 'radar' &&
    activeFilter !== 'saved' &&
    activeFilter !== 'history' &&
    activeFilter !== 'new' &&
    activeFilter !== 'catchup';
  const activeTopicCount = categoryCounts[activeCategoryObj.id] ?? categoryCounts.all ?? 0;

  const activeRegionObj =
    WORLD_REGIONS.find((r) => r.id === activeRegion) || WORLD_REGIONS[0];
  const isRegionFiltered = mode === 'world' && activeRegion !== 'all';
  const isBlindspotActive = mode === 'world' && activeRegion === 'blindspot';
  const activeRegionCount = regionCounts[activeRegionObj.id] ?? regionCounts.all ?? 0;
  const hottestRegionObj =
    mode === 'world' && hottestRegionId
      ? WORLD_REGIONS.find((r) => r.id === hottestRegionId) || null
      : null;

  const cleanActiveQuery = activeQuery.trim().replace(/^\$/, '').toLowerCase();
  const activeTrendingObj =
    cleanActiveQuery && trendingTopics.length > 0
      ? trendingTopics.find((t) => t.term.toLowerCase() === cleanActiveQuery) || null
      : null;

  const showResetPill = isTopicFiltered || isRegionFiltered || Boolean(activeTrendingObj) || activeFilter === 'catchup';
  // World mode has more chips (Topic, Region, Trending, pins), so it always wraps into
  // neat rows on phones instead of squeezing five or more buttons onto one line.
  const wrapLeftRow = openMenu !== null || mode === 'world' || (mode === 'crypto' && showResetPill);

  return (
    <div
      ref={containerRef}
      className={`mb-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-2 relative ${openMenu ? 'z-[80]' : 'z-40'}`}
    >
      {/* Left Cluster: Sleek Topic Dropdown + (World Mode) Region Desk Dropdown + Quick Watchlist/Saved Pills */}
      <div
        ref={leftRowRef}
        className={`flex min-w-0 items-center gap-px sm:gap-1.5 ${
          wrapLeftRow
            ? 'flex-wrap overflow-visible'
            : 'flex-nowrap snap-x snap-mandatory [&>*]:snap-start overflow-x-auto no-scrollbar scroll-pr-6 md:flex-wrap md:overflow-visible'
        }`}
      >
        {/* 1. TOPIC / CATEGORY DROPDOWN (Crypto & World News) */}
        <div className="min-w-0 max-w-full shrink-0 sm:relative md:order-1">
          <ChipButton
            id="topic-filter-dropdown"
            outerClassName="max-w-full"
            type="button"
            onClick={() => setOpenMenu((prev) => (prev === 'topic' ? null : 'topic'))}
            aria-expanded={openMenu === 'topic'}
            aria-haspopup="listbox"
            className={`fp !py-1.5 !px-1 !text-[10px] sm:!px-2.5 sm:!text-[11px] flex min-w-0 max-w-full items-center gap-1.5 cursor-pointer transition-all ${
              isTopicFiltered
                ? 'on shadow-sm'
                : openMenu === 'topic'
                  ? 'border-[var(--accent)] text-[var(--ink)] bg-[var(--surface-solid)]'
                  : 'bg-[var(--surface-solid)] hover:border-[var(--accent)]/50'
            }`}
            title="Select News Topic / Category"
          >
            <Layers className={`h-3.5 w-3.5 shrink-0 opacity-75 ${mode === 'crypto' ? 'hidden sm:block' : ''}`} />
            <span className="text-[9.5px] font-mono uppercase tracking-wider opacity-70 hidden sm:inline">
              TOPIC:
            </span>
            <span>{activeCategoryObj.icon}</span>
            <span className="min-w-0 max-w-full truncate font-bold tracking-wide">
              {activeCategoryObj.label}
            </span>
            <span
              className={`hidden text-[9.5px] font-mono px-1.5 py-0.5 rounded-full leading-none sm:inline ${
                isTopicFiltered
                  ? 'bg-white/20 text-white'
                  : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)]'
              }`}
            >
              {activeTopicCount}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 shrink-0 ${
                openMenu === 'topic' ? 'rotate-180' : ''
              }`}
            />
          </ChipButton>

          {/* Topic Dropdown Menu Popover */}
          {openMenu === 'topic' && (
            <div
              role="listbox"
              aria-label="Topic Categories"
              className="absolute left-0 right-0 sm:right-auto mt-1.5 w-full sm:w-60 filter-popover rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-2xl py-1.5 z-70 backdrop-blur-xl"
            >
              <div className="px-3 py-1 border-b border-[var(--border)]/60 flex items-center justify-between text-[9.5px] font-mono font-bold text-[var(--ink-muted)] uppercase tracking-wider">
                <span>{mode === 'world' ? 'GLOBAL WIRE TOPICS' : 'CRYPTO WIRE TOPICS'}</span>
                <span>DISPATCHES</span>
              </div>
              <div className="py-1">
                {categories.map((cat) => {
                  const isSelected = activeFilter === cat.id;
                  const count = categoryCounts[cat.id] ?? 0;
                  const pinKey = `topic:${cat.id}`;
                  const isPinned = pinnedShortcuts.some((s) => s.key === pinKey);

                  return (
                    <div
                      key={cat.id}
                      className={`w-full px-3 py-1.5 font-mono text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? mode === 'world'
                            ? 'bg-blue-500/15 text-blue-400 font-bold'
                            : 'bg-red-500/15 text-red-400 font-bold'
                          : 'text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSetFilter(cat.id);
                          setOpenMenu(null);
                        }}
                        className="flex-1 text-left flex items-center gap-2 min-h-10 min-w-0 cursor-pointer"
                      >
                        <span className="text-sm shrink-0">{cat.icon}</span>
                        <span className="truncate">{cat.label}</span>
                      </button>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                            isSelected
                              ? mode === 'world'
                                ? 'bg-blue-500/25 text-blue-300'
                                : 'bg-red-500/25 text-red-300'
                              : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)]'
                          }`}
                        >
                          {count}
                        </span>
                        {cat.id !== 'all' && (
                          <button
                            type="button"
                            onClick={(e) =>
                              togglePinShortcut(
                                { key: pinKey, type: 'topic', id: cat.id, label: cat.label, icon: cat.icon },
                                e
                              )
                            }
                            className={`p-0.5 min-h-10 min-w-10 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                              isPinned ? 'text-amber-400' : 'text-[var(--ink-muted)] opacity-60 hover:opacity-100'
                            }`}
                            title={isPinned ? `Unpin ${cat.label} from main bar` : `Pin ${cat.label} shortcut to main bar`}
                          >
                            <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-400' : ''}`} />
                          </button>
                        )}
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 2. REGION DESK DROPDOWN (World News Mode Only) */}
        {mode === 'world' && onSetRegion && (
          <div className="shrink-0 sm:relative md:order-2">
            <ChipButton
              id="region-filter-dropdown"
              type="button"
              onClick={() => setOpenMenu((prev) => (prev === 'region' ? null : 'region'))}
              aria-expanded={openMenu === 'region'}
              aria-haspopup="listbox"
              aria-label={isBlindspotActive ? 'Global Blindspot filter active. Open the region menu.' : undefined}
              className={`fp !py-1.5 !px-1 !text-[10px] sm:!px-2.5 sm:!text-[11px] flex items-center gap-1.5 cursor-pointer transition-all ${
                isBlindspotActive
                  ? '!bg-amber-500 !text-black !border-amber-400 font-black shadow-sm'
                  : isRegionFiltered
                    ? 'on shadow-sm'
                    : openMenu === 'region'
                      ? 'border-blue-400 text-[var(--ink)] bg-[var(--surface-solid)]'
                      : 'bg-[var(--surface-solid)] hover:border-blue-500/50'
              }`}
              title="Filter World News by Geographic Region Desk or Global Blindspot"
            >
              {isBlindspotActive ? (
                <Eye className="w-3.5 h-3.5 text-black shrink-0" />
              ) : (
                <Globe className={`w-3.5 h-3.5 shrink-0 ${isRegionFiltered ? 'text-white' : 'text-blue-400'}`} />
              )}
              <span className="text-[9.5px] font-mono uppercase tracking-wider opacity-75 hidden sm:inline">
                REGION:
              </span>
              {!isBlindspotActive && <span>{activeRegionObj.icon}</span>}
              <span className={`font-bold tracking-wide truncate max-w-[115px] sm:max-w-none ${isBlindspotActive ? 'hidden sm:inline' : ''}`}>
                <span className="sm:hidden">{activeRegionObj.id === 'all' ? 'REGION' : activeRegionObj.shortLabel}</span>
                <span className="hidden sm:inline">{activeRegionObj.label}</span>
              </span>
              <span
                className={`hidden text-[9.5px] font-mono px-1.5 py-0.5 rounded-full leading-none sm:inline ${
                  isBlindspotActive
                    ? 'bg-black/20 text-black font-black'
                    : isRegionFiltered
                      ? 'bg-white/20 text-white'
                      : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)]'
                }`}
              >
                {activeRegionCount}
              </span>
              {!isRegionFiltered && hottestRegionObj && (
                <span
                  className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[8.5px] font-mono font-black bg-amber-500/15 text-amber-400 border border-amber-500/35 leading-none"
                  title={`Hottest Breaking Region Right Now: ${hottestRegionObj.label}`}
                >
                  <Flame className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  <span>{hottestRegionObj.shortLabel}</span>
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                  isBlindspotActive ? 'hidden sm:block' : ''
                } ${openMenu === 'region' ? 'rotate-180' : ''}`}
              />
            </ChipButton>

            {/* Region Desk Dropdown Menu Popover */}
            {openMenu === 'region' && (
              <div
                role="listbox"
                aria-label="World Region Desk"
                className="absolute left-0 right-0 sm:right-auto mt-1.5 w-full sm:w-64 filter-popover rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-2xl py-1.5 z-70 backdrop-blur-xl"
              >
                <div className="px-3 py-1 border-b border-[var(--border)]/60 flex items-center justify-between text-[9.5px] font-mono font-bold text-blue-400 uppercase tracking-wider">
                  <span>🌍 GLOBAL REGION DESK</span>
                  <span>STORIES</span>
                </div>
                <div className="py-1">
                  {WORLD_REGIONS.map((reg) => {
                    const isSelected = activeRegion === reg.id;
                    const isBlindspot = reg.id === 'blindspot';
                    const isHottest = hottestRegionId === reg.id;
                    const recentCount = regionRecentCounts[reg.id] ?? 0;
                    const count = regionCounts[reg.id] ?? 0;
                    const pinKey = `region:${reg.id}`;
                    const isPinned = pinnedShortcuts.some((s) => s.key === pinKey);

                    return (
                      <React.Fragment key={reg.id}>
                        {isBlindspot && (
                          <div className="my-1 border-t border-[var(--border)]/60" />
                        )}
                        <div
                          className={`w-full px-3 py-1.5 font-mono text-xs flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? isBlindspot
                                ? 'bg-amber-500/20 text-amber-400 font-bold'
                                : 'bg-blue-500/15 text-blue-400 font-bold'
                              : isBlindspot
                                ? 'text-amber-400 hover:bg-amber-500/10'
                                : 'text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5'
                          }`}
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              if (['saved', 'history', 'radar', 'catchup'].includes(activeFilter)) {
                                onSetFilter('all');
                              }
                              onSetRegion(reg.id);
                              setOpenMenu(null);
                            }}
                            className="flex-1 text-left min-h-10 min-w-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              {isBlindspot ? (
                                <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              ) : (
                                <span className="text-sm shrink-0">{reg.icon}</span>
                              )}
                              <span className="truncate font-bold">{reg.label}</span>
                              {isHottest && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[8.5px] font-mono font-black bg-amber-500/20 text-amber-400 border border-amber-500/40 shrink-0"
                                  title={`${reg.label} has the highest breaking story velocity right now (${recentCount} fresh)`}
                                >
                                  <Flame className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                  <span>HOT</span>
                                </span>
                              )}
                            </div>
                            {isBlindspot && (
                              <p className="text-[9.5px] text-[var(--ink-muted)] font-sans mt-0.5 pl-5 leading-tight">
                                International stories with zero US domestic media coverage
                              </p>
                            )}
                          </button>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                                isSelected
                                  ? isBlindspot
                                    ? 'bg-amber-500/30 text-amber-300 font-bold'
                                    : 'bg-blue-500/25 text-blue-300'
                                  : isBlindspot
                                    ? 'bg-amber-500/15 text-amber-400'
                                    : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)]'
                              }`}
                            >
                              {count}
                            </span>
                            {reg.id !== 'all' && (
                              <button
                                type="button"
                                onClick={(e) =>
                                  togglePinShortcut(
                                    { key: pinKey, type: 'region', id: reg.id, label: reg.shortLabel, icon: reg.icon },
                                    e
                                  )
                                }
                                className={`min-h-10 min-w-10 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                                  isPinned ? 'text-amber-400' : 'text-[var(--ink-muted)] opacity-60 hover:opacity-100'
                                }`}
                                title={isPinned ? `Unpin ${reg.label} from main bar` : `Pin ${reg.label} shortcut to main bar`}
                              >
                                <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-400' : ''}`} />
                              </button>
                            )}
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. MY DESK Custom Keyword & Ticker Watchlist Pill */}
        <ChipButton
          type="button"
          outerClassName="md:order-4"
          className={`fp shrink-0 cursor-pointer !py-1.5 !px-1 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] ${
            activeFilter === 'radar'
              ? 'on'
              : radarTermsCount > 0
                ? 'border-cyan-500/45 text-cyan-500 dark:text-cyan-400 hover:border-cyan-400'
                : 'border-dashed border-cyan-500/35 text-[var(--ink-muted)] hover:text-cyan-400 hover:border-cyan-400'
          }`}
          onClick={() => onSetFilter(activeFilter === 'radar' ? 'all' : 'radar')}
          title={
            radarTermsCount > 0
              ? `My Desk: View dispatches matching your ${radarTermsCount} custom keywords & tickers`
              : 'My Desk: Add custom keywords, topics, or tickers to build your personal intelligence desk'
          }
        >
          <Star className={`h-3 w-3 ${radarTermsCount > 0 ? 'fill-amber-400 text-amber-400' : 'text-cyan-400'}`} />
          <span>MY DESK</span>
          <span
            className={`hidden text-[9.5px] font-mono px-1 py-0.5 rounded-full leading-none sm:inline ${
              activeFilter === 'radar'
                ? 'bg-white/20 text-white'
                : radarTermsCount > 0
                  ? 'bg-cyan-500/15 text-cyan-500 dark:text-cyan-300'
                  : 'bg-black/5 dark:bg-white/5 text-[var(--ink-muted)]'
            }`}
          >
            {radarTermsCount > 0 ? radarMatchCount : '+'}
          </span>
        </ChipButton>

        {/* 4. TRENDING RIGHT NOW DROPDOWN (Crypto & World News) */}
        {trendingTopics.length > 0 && onSelectTrendingTopic && (
          <div className="min-w-0 max-w-full shrink-0 sm:relative md:order-3">
            <ChipButton
              id="trending-filter-dropdown"
              outerClassName="max-w-full"
              type="button"
              onClick={() => setOpenMenu((prev) => (prev === 'trending' ? null : 'trending'))}
              aria-expanded={openMenu === 'trending'}
              aria-haspopup="listbox"
              className={`fp !py-1.5 !px-1 !text-[10px] sm:!px-2.5 sm:!text-[11px] flex min-w-0 max-w-full items-center gap-1.5 cursor-pointer transition-all ${
                activeTrendingObj
                  ? '!bg-amber-500 !text-black !border-amber-400 font-black shadow-sm'
                  : openMenu === 'trending'
                    ? 'border-amber-400 text-[var(--ink)] bg-[var(--surface-solid)]'
                    : 'bg-[var(--surface-solid)] border-amber-500/35 hover:border-amber-400'
              }`}
              title="Trending Right Now: Top spiking topics across multiple independent news outlets"
            >
              <Flame
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeTrendingObj ? 'fill-black text-black' : 'fill-amber-400 text-amber-400'
                }`}
              />
              <span className="min-w-0 max-w-full truncate font-bold tracking-wide">
                {activeTrendingObj ? (
                  <>
                    <span className="hidden sm:inline">TRENDING: </span>
                    <span>{activeTrendingObj.label.toUpperCase()}</span>
                  </>
                ) : (
                  <span>TRENDING</span>
                )}
              </span>
              <span
                className={`hidden text-[9.5px] font-mono px-1.5 py-0.5 rounded-full leading-none sm:inline ${
                  activeTrendingObj
                    ? 'bg-black/20 text-black font-black'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {activeTrendingObj ? activeTrendingObj.count : trendingTopics.length}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 shrink-0 ${
                  openMenu === 'trending' ? 'rotate-180' : ''
                } ${mode === 'crypto' ? 'hidden sm:block' : ''}`}
              />
            </ChipButton>

            {/* Trending Topics Dropdown Menu Popover */}
            {openMenu === 'trending' && (
              <div
                role="listbox"
                aria-label="Trending Topics Right Now"
                className="absolute left-0 right-0 sm:right-auto mt-1.5 w-full sm:w-64 filter-popover rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-2xl py-1.5 z-70 backdrop-blur-xl"
              >
                <div className="px-3 py-1 border-b border-[var(--border)]/60 flex items-center justify-between text-[9.5px] font-mono font-bold text-amber-400 uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <Flame className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>TRENDING RIGHT NOW</span>
                  </span>
                  <span>STORIES</span>
                </div>
                <div className="py-1">
                  {activeTrendingObj && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTrendingTopic(activeTrendingObj.term);
                          setOpenMenu(null);
                        }}
                        className="w-full px-3 py-1.5 min-h-10 text-left font-mono text-[11px] flex items-center justify-between gap-2 text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer font-bold"
                      >
                        <span className="flex items-center gap-1.5">
                          <X className="w-3.5 h-3.5" />
                          <span>CLEAR TRENDING FILTER</span>
                        </span>
                        <span className="text-[9.5px] opacity-80">ALL</span>
                      </button>
                      <div className="my-1 border-t border-[var(--border)]/60" />
                    </>
                  )}
                  {trendingTopics.map((topic, idx) => {
                    const isSelected = activeTrendingObj?.term === topic.term;
                    const pinKey = `trending:${topic.term}`;
                    const isPinned = pinnedShortcuts.some((s) => s.key === pinKey);

                    return (
                      <div
                        key={topic.term}
                        className={`w-full px-3 py-1.5 font-mono text-xs flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-amber-500/20 text-amber-400 font-bold'
                            : 'text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onSelectTrendingTopic(topic.term);
                            setOpenMenu(null);
                          }}
                          className="flex-1 text-left flex items-center gap-2 min-h-10 min-w-0 cursor-pointer"
                        >
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 shrink-0">
                            0{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-bold">{topic.label}</div>
                            <div className="text-[9.5px] text-[var(--ink-muted)] font-normal">
                              Spiking across {topic.pubCount} outlets
                            </div>
                          </div>
                        </button>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                              isSelected
                                ? 'bg-amber-500/30 text-amber-300 font-bold'
                                : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)]'
                            }`}
                          >
                            {topic.count}
                          </span>
                          <button
                            type="button"
                            onClick={(e) =>
                              togglePinShortcut(
                                { key: pinKey, type: 'trending', id: topic.term, label: topic.label.toUpperCase(), icon: '🔥' },
                                e
                              )
                            }
                            className={`p-0.5 min-h-10 min-w-10 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                              isPinned ? 'text-amber-400' : 'text-[var(--ink-muted)] opacity-60 hover:opacity-100'
                            }`}
                            title={isPinned ? `Unpin ${topic.label} from main bar` : `Pin ${topic.label} shortcut to main bar`}
                          >
                            <Pin className={`w-3 h-3 ${isPinned ? 'fill-amber-400' : ''}`} />
                          </button>
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. SAVED / Read-Later Queue & History Filter Pill */}
        <ChipButton
          type="button"
          outerClassName="md:order-5"
          className={`fp shrink-0 cursor-pointer !py-1.5 !px-1 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] ${
            activeFilter === 'saved' || activeFilter === 'history'
              ? 'on'
              : savedArticles.length > 0
                ? 'border-amber-500/40 text-amber-400'
                : ''
          }`}
          onClick={() =>
            onSetFilter(
              activeFilter === 'saved' || activeFilter === 'history'
                ? 'all'
                : savedArticles.length === 0 && readHistoryCount > 0
                  ? 'history'
                  : 'saved'
            )
          }
          title="View your Saved Read-Later queue & Recently Read history"
        >
          <Bookmark className={`w-3 h-3 ${savedArticles.length > 0 ? 'fill-amber-400 text-amber-400' : ''}`} />
          <span>SAVED</span>
          <span
            className={`hidden text-[9.5px] font-mono px-1 py-0.5 rounded-full leading-none sm:inline ${
              activeFilter === 'saved' || activeFilter === 'history'
                ? 'bg-white/20 text-white'
                : 'bg-black/5 dark:bg-white/5 text-[var(--ink-muted)]'
            }`}
          >
            {savedArticles.length}
          </span>
        </ChipButton>

        {/* Feature 6B: 1-Tap Pinned Filter Shortcut Pills (Pin any Topic, Region, or Trending item from the dropdowns) */}
        {pinnedShortcuts.map((shortcut) => {
          const isShortcutActive =
            (shortcut.type === 'topic' && activeFilter === shortcut.id) ||
            (shortcut.type === 'region' && mode === 'world' && activeRegion === shortcut.id) ||
            (shortcut.type === 'trending' && cleanActiveQuery === shortcut.id.toLowerCase());

          return (
            <div
              key={shortcut.key}
              className={`${mode === 'crypto' ? 'hidden sm:flex' : 'flex'} shrink-0 md:order-6`}
            >
              <ChipButton
                type="button"
                onClick={() => {
                  if (shortcut.type === 'topic') {
                    onSetFilter(isShortcutActive ? 'all' : shortcut.id);
                  } else if (shortcut.type === 'region' && onSetRegion) {
                    if (['saved', 'history', 'radar', 'catchup'].includes(activeFilter)) {
                      onSetFilter('all');
                    }
                    onSetRegion((isShortcutActive ? 'all' : shortcut.id) as WorldRegionId);
                  } else if (shortcut.type === 'trending' && onSelectTrendingTopic) {
                    if (['saved', 'history', 'radar', 'catchup'].includes(activeFilter)) {
                      onSetFilter('all');
                    }
                    onSelectTrendingTopic(shortcut.id);
                  }
                }}
                className={`fp shrink-0 cursor-pointer !py-1.5 !px-1 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] flex items-center gap-1 transition-all ${
                  isShortcutActive
                    ? 'on shadow-sm'
                    : 'border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-amber-500/40'
                }`}
                title={`1-Tap Pinned Shortcut: ${shortcut.label} (pin/unpin inside dropdowns)`}
              >
                {shortcut.icon && <span>{shortcut.icon}</span>}
                <span>{shortcut.label}</span>
              </ChipButton>
            </div>
          );
        })}

        {/* Quick 1-Tap Reset Chip when a Topic, Region, Trending, or Catch-Up filter is active */}
        {showResetPill && (
          <ChipButton
            type="button"
            outerClassName="md:order-7"
            onClick={() => {
              onSetFilter('all');
              if (onSetRegion) onSetRegion('all');
              if (activeTrendingObj && onSelectTrendingTopic) {
                onSelectTrendingTopic(activeTrendingObj.term);
              }
            }}
            className="fp shrink-0 cursor-pointer !py-1.5 !px-1 !text-[9.5px] sm:!px-2 sm:!text-[10px] border-[var(--accent)]/40 text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center gap-1"
            title="Reset Topic, Region, and Trending filters back to All"
          >
            <X className="w-3 h-3" />
            <span>RESET</span>
          </ChipButton>
        )}

        {!openMenu && stripOverflow && (
          <div
            data-strip-fade
            aria-hidden="true"
            className={`pointer-events-none sticky right-0 h-8 w-6 shrink-0 self-center bg-gradient-to-l from-[var(--bg)] to-transparent md:!hidden ${isBlindspotActive ? 'block' : mode === 'crypto' ? 'block' : 'hidden min-[344px]:block'}`}
          />
        )}
      </div>

      {/* Right Cluster: Streamlined Utility Controls (Signal, 60s Brief, Cards/Wire Switcher) */}
      <div className="flex w-full shrink-0 flex-nowrap items-center justify-between gap-1 sm:justify-end sm:gap-1.5 md:w-auto md:flex-wrap">
        <div className="flex min-w-0 flex-1 items-center gap-px overflow-x-auto no-scrollbar sm:gap-1.5 md:flex-none md:overflow-visible">
          {/* Play Saved Queue Button when Saved Tab is Active */}
          {savedArticles.length > 0 && onPlaySavedQueue && activeFilter === 'saved' && (
            <ChipButton
              type="button"
              onClick={onPlaySavedQueue}
              className="fp shrink-0 !py-1.5 !px-1 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] border-emerald-500/50 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-black flex items-center gap-1 transition-all cursor-pointer font-bold"
              title="Listen to all saved dispatches hands-free in Audio Mini-Player"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>PLAY SAVED</span>
            </ChipButton>
          )}

          {/* Techmeme-Style Story Deduplication Toggle */}
          {onToggleGroupDuplicates && (
            <ChipButton
              type="button"
              onClick={onToggleGroupDuplicates}
              className={`fp shrink-0 !py-1.5 !px-0.5 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] flex items-center gap-1 transition-all cursor-pointer ${
                groupDuplicates
                  ? mode === 'world'
                    ? 'border-blue-500/55 bg-blue-500/15 text-blue-500 dark:text-blue-400 shadow-sm'
                    : 'border-cyan-500/55 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 shadow-sm'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-cyan-500/40'
              }`}
              title={
                groupDuplicates
                  ? `Grouped Stories ON (${hiddenDuplicateCount} duplicate wires collapsed into +WIRES compare bars). Click to expand all wires.`
                  : 'Group Duplicate Stories: combine multi-outlet coverage of the same event into 1 clean card'
              }
            >
              <Layers className="w-3 h-3" />
              <span>GROUPED</span>
              {groupDuplicates && hiddenDuplicateCount > 0 && (
                <span className="hidden text-[9.5px] font-mono px-1 py-0.5 rounded-full leading-none bg-black/15 dark:bg-white/15 sm:inline">
                  -{hiddenDuplicateCount}
                </span>
              )}
            </ChipButton>
          )}

          {/* Anti-Clickbait Signal Filter Toggle */}
          <ChipButton
            type="button"
            onClick={onToggleSignalOnly}
            className={`fp shrink-0 !py-1.5 !px-0.5 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] flex items-center gap-1 transition-all cursor-pointer ${
              signalOnly
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-emerald-500/40'
            }`}
            title={
              signalOnly
                ? `Signal Only active (${hiddenFluffCount} clickbait/price-prediction hype headlines hidden). Click to show all.`
                : 'Signal Only: hide speculative price predictions, sponsored hype, and clickbait'
            }
          >
            <Crosshair className={`w-3 h-3 ${signalOnly ? 'text-emerald-400' : ''}`} />
            <span>SIGNAL</span>
            {signalOnly && hiddenFluffCount > 0 && (
              <span className="hidden text-[9.5px] font-mono px-1 py-0.5 rounded-full leading-none bg-emerald-500/20 text-emerald-300 sm:inline">
                -{hiddenFluffCount}
              </span>
            )}
          </ChipButton>

          {/* 60-Second Brief Toggle Pill */}
          <ChipButton
            type="button"
            onClick={onToggleBrief}
            aria-pressed={showBrief}
            className={`fp shrink-0 !py-1.5 !px-0.5 !text-[9.5px] sm:!px-2 sm:!text-[10.5px] cursor-pointer ${
              showBrief
                ? mode === 'world'
                  ? 'border-blue-500/50 bg-blue-500/10 text-blue-400'
                  : 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                : ''
            }`}
            title="Toggle 60-Second Executive Brief"
          >
            <Zap className="w-3 h-3" />
            <span>BRIEF</span>
            {showBrief ? <ChevronUp className="hidden h-3 w-3 sm:block" /> : <ChevronDown className="hidden h-3 w-3 sm:block" />}
          </ChipButton>
        </div>

        {/* Compact Cards vs Wire Switcher */}
        <div className="inline-flex shrink-0 items-center rounded-lg border border-[var(--border)] bg-black/10 p-0 dark:bg-white/5 sm:p-0.5">
          <button
            type="button"
            onClick={() => viewMode !== 'grid' && onToggleViewMode()}
            className={`px-2 py-1 min-h-10 min-w-10 rounded text-[9.5px] font-mono font-bold sm:text-[10px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Switch to Card Grid View"
          >
            <LayoutGrid className="w-3 h-3" />
            <span>CARDS</span>
          </button>
          <button
            type="button"
            onClick={() => viewMode !== 'wire' && onToggleViewMode()}
            className={`px-2 py-1 min-h-10 min-w-10 rounded text-[9.5px] font-mono font-bold sm:text-[10px] flex items-center justify-center gap-1 transition-all cursor-pointer ${
              viewMode === 'wire'
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
            title="Switch to High-Density Terminal Wire Stream"
          >
            <List className="w-3 h-3" />
            <span>WIRE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
