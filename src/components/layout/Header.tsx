import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Sun, Moon, RefreshCw, Menu, ExternalLink, Gauge, X,
  Clock, Download, Calendar, SlidersHorizontal, Bell, BellRing, Zap, Globe, Check
} from 'lucide-react';
import { AppMode, FearGreedData } from '../../types';
import { OTHER_SITES } from '../../config/feeds';

interface HeaderProps {
  mode: AppMode;
  query: string;
  loading: boolean;
  isDark: boolean;
  isInstalled: boolean;
  notificationsEnabled: boolean;
  fearGreed: FearGreedData | null;
  menuOpen: boolean;
  onSetQuery: (q: string) => void;
  onSetFilter: (f: string) => void;
  onResetRegion?: () => void;
  tech:boolean;
  onModeSwitch: (m: AppMode,tech?:boolean) => void;
  onToggleDark: () => void;
  onManualRefresh: () => void;
  onInstallClick: () => void;
  onOpenFearGreed: () => void;
  onOpenDoomsday: () => void;
  onOpenCatalysts: () => void;
  onOpenDashboard: () => void;
  onOpenNotifications: () => void;
  onMenuOpenChange: (open: boolean) => void;
}

interface OverflowMenuProps {
  isDark: boolean;
  isInstalled: boolean;
  onToggleDark: () => void;
  onInstallClick: () => void;
  onOpenCatalysts: () => void;
  onOpenDashboard: () => void;
  onClose: () => void;
}

const MENU_ROW_CLASS =
  'w-full min-h-11 flex items-center justify-between gap-2 px-3 py-2 text-xs font-mono font-bold text-[var(--ink)] bg-[var(--surface-solid)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer';

function OverflowMenu({
  isDark,
  isInstalled,
  onToggleDark,
  onInstallClick,
  onOpenCatalysts,
  onOpenDashboard,
  onClose,
}: OverflowMenuProps) {
  return (
    <motion.div
      id="hattys-tools-menu"
      tabIndex={-1}
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ duration: 0.16 }}
      className="tools-menu-panel touch-scroll bg-[var(--surface-solid)] border border-[var(--border)] rounded-xl shadow-2xl text-[var(--ink)] outline-none"
    >
      <div className="sticky top-0 p-3 text-[10px] font-mono text-[var(--ink-muted)] uppercase border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-between">
        <span>Hatty's Network</span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-emerald-500 dark:text-emerald-400">Online</span>
        </span>
      </div>

      <div className="p-2 border-b border-[var(--border)] bg-black/5 dark:bg-white/5 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenDashboard();
          }}
          className={`${MENU_ROW_CLASS} hover:border-[var(--accent)]`}
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
            <span>CUSTOMIZE FEED</span>
          </span>
          <span className="text-[10px] text-[var(--ink-muted)]">SETTINGS</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenCatalysts();
          }}
          className={`${MENU_ROW_CLASS} hover:border-amber-400`}
        >
          <span className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" />
            <span>CATALYST CALENDAR</span>
          </span>
          <span className="text-[10px] text-[var(--ink-muted)]">EVENTS</span>
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          className={`${MENU_ROW_CLASS} hover:border-[var(--accent)]`}
        >
          <span className="flex items-center gap-2">
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
            <span>{isDark ? 'LIGHT MODE' : 'DARK MODE'}</span>
          </span>
          <span className="text-[10px] text-[var(--ink-muted)]">{isDark ? 'NOW: DARK' : 'NOW: LIGHT'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onInstallClick();
          }}
          className="w-full min-h-11 flex items-center justify-between gap-2 px-3 py-2 text-xs font-mono font-bold text-white bg-gradient-to-r from-red-600 via-purple-600 to-blue-600 rounded-lg shadow-md hover:opacity-95 transition-opacity cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {isInstalled ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>{isInstalled ? 'APP INSTALLED' : 'INSTALL APP'}</span>
          </span>
          <span className="text-[10px] opacity-80">{isInstalled ? 'READY' : 'FREE'}</span>
        </button>
      </div>

      <div className="py-1">
        <div className="px-4 py-1.5 text-[9.5px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          Hatty's Ecosystem
        </div>
        {OTHER_SITES.map((site) => (
          <a
            key={site.url}
            href={site.url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-11 flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[var(--ink)] hover:bg-[var(--accent)] hover:text-white transition-colors group"
            onClick={onClose}
          >
            <span className="font-medium">{site.name}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 transition-opacity" />
          </a>
        ))}
      </div>
    </motion.div>
  );
}

export function Header({
  mode,
  query,
  loading,
  isDark,
  isInstalled,
  notificationsEnabled,
  fearGreed,
  menuOpen,
  onSetQuery,
  onSetFilter,
  onResetRegion,
  tech,onModeSwitch,
  onToggleDark,
  onManualRefresh,
  onInstallClick,
  onOpenFearGreed,
  onOpenDoomsday,
  onOpenCatalysts,
  onOpenDashboard,
  onOpenNotifications,
  onMenuOpenChange,
}: HeaderProps) {
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const mobileSearchRef = useRef<HTMLInputElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const searchFocusTimer = useRef<number | null>(null);

  /* Collapse the mobile header to a single slim row while scrolling down;
     expand again on upward scroll or near the top of the page.

     The header is in normal document flow, so changing its height changes the
     page's scrollHeight and Chrome's scroll anchoring nudges scrollY. Without
     guards that adjustment reads as an "up" gesture and the header flickers
     between states. Layout-height changes are ignored, direction changes are
     locked briefly after a toggle, and collapsing is skipped near the bottom. */
  useEffect(() => {
    let lastY = window.scrollY;
    let lastScrollHeight = document.documentElement.scrollHeight;
    let lockUntil = 0;
    let ignoreHeightUntil = 0;
    let timer: number | null = null;
    let settleTimer: number | null = null;

    const refreshBaseline = () => {
      lastY = window.scrollY;
      lastScrollHeight = document.documentElement.scrollHeight;
    };

    /* Once the height transition and scroll anchoring settle, compare the
       page's final position with where anchoring alone would have left it.
       If the user also moved it the other way, honor that reversal now rather
       than leaving the header stuck for the whole cooldown. */
    const scheduleSettle = (next: boolean, fromY: number, fromHeight: number, allowReversal: boolean) => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        refreshBaseline();
        if (!allowReversal) return;
        const header = headerRef.current;
        if (!header) return;
        const toHeight = header.getBoundingClientRect().height;
        const heightShift = next ? fromHeight - toHeight : toHeight - fromHeight;
        if (heightShift <= 0) return;
        const expectedY = next ? fromY - heightShift : fromY + heightShift;
        const drift = window.scrollY - expectedY;
        if (next ? drift >= -24 : drift <= 24) return;

        const corrected = !next;
        const correctedFromY = window.scrollY;
        collapsedRef.current = corrected;
        setCollapsed(corrected);
        const now = Date.now();
        lockUntil = now + 500;
        ignoreHeightUntil = now + 700;
        scheduleSettle(corrected, correctedFromY, toHeight, false);
      }, 400);
    };

    const update = () => {
      timer = null;
      const y = window.scrollY;
      const height = document.documentElement.scrollHeight;

      if (query || document.activeElement === mobileSearchRef.current) {
        collapsedRef.current = false;
        setCollapsed(false);
        lastY = y;
        lastScrollHeight = height;
        return;
      }

      const now = Date.now();

      // Our own collapse/expand changes the document height and scroll anchor.
      // Ignore height adjustments during that brief window only; a height
      // change from loading content must not swallow a real scroll gesture.
      if (height !== lastScrollHeight) {
        lastScrollHeight = height;
        if (now < ignoreHeightUntil) {
          lastY = y;
          return;
        }
      }

      if (now < lockUntil) {
        lastY = y;
        return;
      }

      const delta = y - lastY;
      const nearBottom = y + window.innerHeight >= height - 120;
      let next: boolean | null = null;
      if (y < 96) {
        next = false;
      } else if (delta > 10 && !nearBottom) {
        next = true;
      } else if (delta < -10) {
        next = false;
      }

      if (next !== null && next !== collapsedRef.current) {
        const fromHeight = headerRef.current?.getBoundingClientRect().height ?? 0;
        collapsedRef.current = next;
        setCollapsed(next);
        lockUntil = now + 500;
        ignoreHeightUntil = now + 700;
        scheduleSettle(next, y, fromHeight, true);
      }
      lastY = y;
    };

    const handleScroll = () => {
      if (timer === null) timer = window.setTimeout(update, 50);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timer !== null) window.clearTimeout(timer);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [query]);

  /* Escape closes the consolidated overflow menu and returns focus to its trigger. */
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMenuOpenChange(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, onMenuOpenChange]);

  /* Clear any pending search-focus timer on unmount. */
  useEffect(() => () => {
    if (searchFocusTimer.current !== null) window.clearTimeout(searchFocusTimer.current);
  }, []);

  /* Only return focus to the header trigger if it opened the menu. */
  useEffect(() => {
    if (!menuOpen) menuTriggerRef.current = null;
  }, [menuOpen]);

  /* Move keyboard focus into the menu on open so it is reachable from Tools. */
  useEffect(() => {
    if (!menuOpen) return;
    const firstItem = document.querySelector<HTMLElement>('#hattys-tools-menu button, #hattys-tools-menu a');
    firstItem?.focus();
  }, [menuOpen]);

  const resetFeed = () => {
    onSetFilter('all');
    onResetRegion?.();
    onSetQuery('');
  };

  const expandAndFocusSearch = () => {
    collapsedRef.current = false;
    setCollapsed(false);
    if (searchFocusTimer.current !== null) window.clearTimeout(searchFocusTimer.current);
    searchFocusTimer.current = window.setTimeout(() => {
      mobileSearchRef.current?.focus();
      searchFocusTimer.current = null;
    }, 320);
  };

  const menuButton = (sizeClass = 'w-10 h-10') => (
    <button
      type="button"
      aria-expanded={menuOpen}
      aria-controls="hattys-tools-menu"
      className={`ibtn ${sizeClass} p-0 flex items-center justify-center shrink-0 cursor-pointer`}
      onClick={(event) => {
        menuTriggerRef.current = event.currentTarget;
        onMenuOpenChange(!menuOpen);
      }}
      title="Hatty's Ecosystem & Quick Tools"
    >
      <Menu className="w-4 h-4" />
    </button>
  );

  return (
    <header
      id="hdr"
      ref={headerRef}
      className="relative z-30 border-b border-[var(--border)]/60 bg-[var(--surface-solid)]"
    >
      <div className="max-w-[1440px] mx-auto px-2.5 py-2 sm:px-4 sm:py-2.5">
        {/* Mobile & Tablet Layout (< lg) */}
        <div className={`flex flex-col lg:hidden ${collapsed ? 'gap-0' : 'gap-2'}`}>
          {/* Mobile Row 1: Brand & Primary Actions (every control is 40px+) */}
          <div className="relative z-30 flex items-center justify-between gap-1.5 w-full">
            <button
              type="button"
              className="flex items-center gap-1.5 cursor-pointer min-w-0 min-h-10 -ml-1 pl-1 pr-1 text-left"
              onClick={resetFeed}
              aria-label="Hatty's News home feed"
            >
              <div className="relative group shrink-0">
                <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-red-600 to-blue-600 blur-sm opacity-50" />
                <img
                  src="/favicon.svg"
                  alt=""
                  className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-white/20 shadow-md"
                />
              </div>
              <span className={`logo font-display tracking-tight whitespace-nowrap truncate ${collapsed ? 'text-[15px]' : 'text-base'} sm:text-xl`}>
                Hatty’s <b>News</b>
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {collapsed ? (
                <>
                  <button
                    type="button"
                    onClick={() => onModeSwitch(mode === 'crypto' ? 'world' : 'crypto')}
                    className={`ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 cursor-pointer ${
                      mode === 'world' ? 'text-blue-500 dark:text-blue-400' : 'text-red-500'
                    }`}
                    title={`Switch to ${mode === 'crypto' ? 'World News' : 'Crypto'}`}
                    aria-label={`Switch to ${mode === 'crypto' ? 'World News' : 'Crypto'}`}
                  >
                    {mode === 'crypto' ? <Zap className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={expandAndFocusSearch}
                    className="ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 cursor-pointer"
                    title="Search the wire"
                    aria-label="Search the wire"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  {mode === 'crypto' ? (
                    <button
                      className="ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 cursor-pointer"
                      onClick={onOpenFearGreed}
                      title="Fear & Greed Index"
                      aria-label="Fear & Greed Index"
                    >
                      <Gauge className="w-4 h-4 text-[var(--accent)]" />
                    </button>
                  ) : (
                    <button
                      className="ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 bg-red-500/10 text-red-500 border border-red-500/30 shadow-[0_0_8px_rgba(239,68,68,0.25)] cursor-pointer"
                      onClick={onOpenDoomsday}
                      title="Doomsday Clock (as of Jan 27, 2026): 85 Seconds to Midnight"
                      aria-label="Doomsday Clock: 85 seconds to midnight"
                    >
                      <Clock className="w-4 h-4 text-red-500 animate-pulse" />
                    </button>
                  )}

                  <button
                    className={`ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      notificationsEnabled
                        ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                    onClick={onOpenNotifications}
                    aria-label={notificationsEnabled ? 'Breaking news alerts active' : 'Enable breaking news notifications'}
                    title={notificationsEnabled ? 'Breaking News Alerts: Active' : 'Enable Breaking News Notifications'}
                  >
                    {notificationsEnabled ? (
                      <BellRing className="w-4 h-4 text-emerald-500 dark:text-emerald-400 animate-bounce" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    className="ibtn w-10 h-10 p-0 flex items-center justify-center shrink-0 cursor-pointer"
                    onClick={onManualRefresh}
                    aria-label={`Refresh all ${mode === 'world' ? 'world' : 'crypto'} feeds now`}
                    title={`Refresh All ${mode === 'world' ? 'World' : 'Crypto'} Feeds Now`}
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[var(--accent)]' : ''}`} />
                  </button>
                </>
              )}

              {menuButton()}
            </div>
          </div>

          {/* Mobile Row 2: Mode Switcher & Search (collapses away on scroll down) */}
          <div
            aria-hidden={collapsed}
            className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-out ${
              collapsed ? 'max-h-0 opacity-0 pointer-events-none' : 'max-h-40 opacity-100'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full pt-0.5">
              <div className="flex items-center p-1 bg-[var(--bg2)] border border-[var(--border)] rounded-xl shadow-sm sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => onModeSwitch('crypto')} aria-pressed={mode === 'crypto'} data-edition='crypto'
                  tabIndex={collapsed ? -1 : undefined}
                  className={`flex-1 sm:flex-initial sm:px-4 min-h-10 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                    mode === 'crypto'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-[0_0_15px_rgba(220,38,38,0.5)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Zap aria-hidden="true" size={15} />
                  <span>CRYPTO</span>
                </button>
                <button
                  type="button"
                  onClick={() => onModeSwitch('world')} aria-pressed={mode === 'world'&&!tech} data-edition='world'
                  tabIndex={collapsed ? -1 : undefined}
                  className={`flex-1 sm:flex-initial sm:px-4 min-h-10 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer ${
                    mode === 'world'&&!tech
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.5)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Globe aria-hidden="true" size={15} />
                  <span>WORLD NEWS</span>
                </button>
<button type="button" data-edition="tech" aria-pressed={tech} tabIndex={collapsed?-1:undefined} onClick={()=>onModeSwitch("world",true)}>AI &amp; Tech</button>
              </div>

              <div className="flex-1 w-full relative">
                <input
                  ref={mobileSearchRef}
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  aria-label="Search headlines" placeholder={tech?'Search AI & tech':mode === 'world' ? 'Search world news' : 'Search crypto news'}
                  className="w-full h-10 bg-[var(--surface-solid)] border border-[var(--border)] focus:border-[var(--accent)] text-[var(--ink)] text-[16px] sm:text-xs rounded-xl py-2 pl-9 pr-11 outline-none font-sans placeholder:text-[var(--ink-muted)] transition-all"
                  value={query}
                  tabIndex={collapsed ? -1 : undefined}
                  onChange={(e) => onSetQuery(e.target.value)}
                />
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)]" />
                {query && (
                  <button
                    type="button"
                    onClick={() => onSetQuery('')}
                    aria-label="Clear search"
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Layout (>= lg) */}
        <div className="hidden lg:flex items-center gap-1.5 lg:gap-2 xl:gap-3 w-full">
          {/* Logo with Mode Badge */}
          <button
            type="button"
            className="flex items-center gap-1.5 lg:gap-2 cursor-pointer shrink-0 text-left"
            onClick={resetFeed}
            aria-label="Hatty's News home feed"
          >
            <div className="relative group shrink-0">
              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-red-600 to-blue-600 blur-sm opacity-50 group-hover:opacity-100 transition-opacity" />
              <img
                src="/favicon.svg"
                alt=""
                className="relative w-7 h-7 rounded-lg border border-white/20 shadow-md group-hover:scale-105 transition-transform"
              />
            </div>
            <span className="logo text-lg lg:text-xl font-display tracking-tight shrink-0 whitespace-nowrap">Hatty’s <b>News</b></span>

          </button>

          {/* Mode Switcher Buttons */}
          <div className="flex items-center p-0.5 bg-[var(--bg2)] border border-[var(--border)] rounded-full shrink-0">
            <button
              onClick={() => onModeSwitch('crypto')} aria-pressed={mode === 'crypto'} data-edition='crypto'
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1 transition-all duration-200 cursor-pointer ${
                mode === 'crypto'
                  ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-[0_0_12px_rgba(220,38,38,0.4)] scale-100'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] scale-95'
              }`}
            >
              <Zap aria-hidden="true" size={15} />
              <span>CRYPTO</span>
            </button>
            <button
              onClick={() => onModeSwitch('world')} aria-pressed={mode === 'world'&&!tech} data-edition='world'
              className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1 transition-all duration-200 cursor-pointer ${
                mode === 'world'&&!tech
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-[0_0_12px_rgba(37,99,235,0.4)] scale-100'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)] scale-95'
              }`}
            >
              <Globe aria-hidden="true" size={15} />
              <span>WORLD<span className="hidden 2xl:inline"> NEWS</span></span>
            </button>
<button type="button" data-edition="tech" aria-pressed={tech}  onClick={()=>onModeSwitch("world",true)}>AI &amp; Tech</button>
          </div>

          {/* Search Box */}
          <div className="flex-1 min-w-[110px] max-w-[200px] xl:max-w-[250px] 2xl:max-w-[310px] relative">
            <input
              id="terminal-search-input"
              type="text"
              aria-label="Search headlines" placeholder={tech?'Search AI & tech':mode === 'world' ? 'Search world news' : 'Search crypto news'}
              className="w-full bg-[var(--surface-solid)] border border-[var(--border)] focus:border-[var(--accent)] text-[var(--ink)] text-xs rounded-xl py-1.5 pl-8 pr-7 outline-none font-sans placeholder:text-[var(--ink-muted)] transition-all"
              value={query}
              onChange={(e) => onSetQuery(e.target.value)}
            />
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ink-muted)]" />
            {query ? (
              <button
                onClick={() => onSetQuery('')}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <kbd className="hidden xl:inline-flex absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 text-[9px] font-mono font-bold text-[var(--ink-muted)] pointer-events-none">
                /
              </kbd>
            )}
          </div>

          {/* Desktop Action Buttons */}
          <div className="flex items-center gap-1 lg:gap-1.5 shrink-0 ml-auto">
            {!isInstalled && (
              <button 
                onClick={onInstallClick}
                className="ibtn w-8 h-8 p-0 xl:w-auto xl:px-2.5 xl:py-1 flex items-center justify-center gap-1 font-mono text-[11px] text-[var(--ink)] bg-gradient-to-r from-red-600/15 via-purple-600/15 to-blue-600/15 hover:from-red-600/30 hover:to-blue-600/30 border border-[var(--border)] shadow-sm shrink-0 cursor-pointer" 
                title="Install Hatty's News App"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span className="hidden xl:inline font-bold">INSTALL</span>
              </button>
            )}

            {mode === 'crypto' ? (
              <button
                className="ibtn w-auto px-2 py-1 flex items-center gap-1 font-mono text-[11px] shrink-0 cursor-pointer"
                onClick={onOpenFearGreed}
                title="Fear & Greed Index"
              >
                <Gauge className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                {fearGreed && (
                  <span className="font-bold text-[11px]" style={{
                    color: parseInt(fearGreed.value) > 75 ? '#22c55e' : parseInt(fearGreed.value) > 50 ? '#84cc16' : parseInt(fearGreed.value) > 25 ? '#eab308' : '#ef4444'
                  }}>
                    {fearGreed.value}
                    <span className="hidden 2xl:inline ml-1 font-normal text-[10px] opacity-80">
                      {fearGreed.value_classification.split(' ')[0]}
                    </span>
                  </span>
                )}
              </button>
            ) : (
              <button
                className="ibtn w-auto px-2 py-1 flex items-center gap-1 font-mono text-[11px] shrink-0 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 shadow-[0_0_8px_rgba(239,68,68,0.2)] transition-all cursor-pointer"
                onClick={onOpenDoomsday}
                title="Doomsday Clock (as of Jan 27, 2026): 85 Seconds to Midnight"
              >
                <Clock className="w-3.5 h-3.5 text-red-500 animate-pulse shrink-0" />
                <span className="font-bold tracking-tight text-[11px] text-red-500">
                  85s<span className="hidden 2xl:inline ml-1 font-normal text-[10px]">MIDNIGHT</span>
                </span>
              </button>
            )}

            <button
              className="ibtn w-8 h-8 p-0 xl:w-auto xl:px-2.5 xl:py-1 flex items-center justify-center gap-1 font-mono text-[11px] shrink-0 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-all cursor-pointer"
              onClick={onOpenCatalysts}
              title="Economic & Crypto Catalyst Calendar"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="hidden xl:inline font-bold tracking-tight">CATALYSTS</span>
            </button>

            <button
              className="ibtn w-8 h-8 p-0 xl:w-auto xl:px-2.5 xl:py-1 flex items-center justify-center gap-1 font-mono text-[11px] shrink-0 bg-[var(--surface-solid)] hover:border-[var(--accent)] transition-all cursor-pointer"
              onClick={onOpenDashboard}
              title="Personalized Feed Dashboard & Settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span className="hidden xl:inline font-bold tracking-tight">CUSTOMIZE</span>
            </button>

            <button
              className={`ibtn w-8 h-8 p-0 xl:w-auto xl:px-2.5 xl:py-1 flex items-center justify-center gap-1 font-mono text-[11px] shrink-0 transition-all cursor-pointer ${
                notificationsEnabled
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 dark:text-emerald-400 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
              onClick={onOpenNotifications}
              title={notificationsEnabled ? 'Breaking News Alerts: Active' : 'Enable Breaking News Notifications'}
            >
              {notificationsEnabled ? (
                <BellRing className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 animate-bounce shrink-0" />
              ) : (
                <Bell className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden xl:inline font-bold tracking-tight">
                {notificationsEnabled ? 'ALERTS ON' : 'ALERTS'}
              </span>
            </button>

            <button 
              className="ibtn w-8 h-8 p-0 flex items-center justify-center shrink-0 cursor-pointer" 
              onClick={onToggleDark}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              className="ibtn w-8 h-8 p-0 flex items-center justify-center shrink-0 cursor-pointer"
              onClick={onManualRefresh}
              title={`Refresh All ${mode === 'world' ? 'World' : 'Crypto'} Feeds Now`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[var(--accent)]' : ''}`} />
            </button>

            {menuButton('w-8 h-8')}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-[90]" onClick={() => onMenuOpenChange(false)} />
            <OverflowMenu
              isDark={isDark}
              isInstalled={isInstalled}
              onToggleDark={onToggleDark}
              onInstallClick={onInstallClick}
              onOpenCatalysts={onOpenCatalysts}
              onOpenDashboard={onOpenDashboard}
              onClose={() => onMenuOpenChange(false)}
            />
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
