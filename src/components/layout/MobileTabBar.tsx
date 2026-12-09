import React, { useEffect, useRef } from 'react';
import { Bookmark, Crosshair, Newspaper, Wrench } from 'lucide-react';

interface MobileTabBarProps {
  filter: string;
  savedCount: number;
  radarCount: number;
  toolsOpen: boolean;
  menuOrigin: 'header' | 'tools' | null;
  onSelectFeed: () => void;
  onSelectSaved: () => void;
  onSelectRadar: () => void;
  onToggleTools: () => void;
}

interface TabItem {
  key: 'feed' | 'saved' | 'radar' | 'tools';
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  active: boolean;
  badge?: number;
  onClick: () => void;
}

/**
 * Fixed mobile bottom navigation. Owns the bottom edge, with the market ticker
 * stacked directly above it, and keeps every target at 56px tall (well above
 * the 40px minimum). Hidden from `lg` upward where the desktop header takes over.
 */
export function MobileTabBar({
  filter,
  savedCount,
  radarCount,
  toolsOpen,
  menuOrigin,
  onSelectFeed,
  onSelectSaved,
  onSelectRadar,
  onToggleTools,
}: MobileTabBarProps) {
  const feedActive = filter !== 'saved' && filter !== 'history' && filter !== 'radar';
  const toolsButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasToolsOpen = useRef(toolsOpen);
  const restoreFocusOnClose = useRef(false);

  /* Only a deliberate Escape close returns focus, and only when Tools opened the
     menu — so choosing a menu action that launches a dialog never leaves focus
     stranded on the tab bar behind it. */
  useEffect(() => {
    if (!toolsOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menuOrigin === 'tools') {
        restoreFocusOnClose.current = true;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toolsOpen, menuOrigin]);

  useEffect(() => {
    if (wasToolsOpen.current && !toolsOpen && restoreFocusOnClose.current) {
      toolsButtonRef.current?.focus();
      restoreFocusOnClose.current = false;
    }
    wasToolsOpen.current = toolsOpen;
  }, [toolsOpen]);

  const tabs: TabItem[] = [
    {
      key: 'feed',
      label: 'FEED',
      icon: Newspaper,
      active: feedActive,
      onClick: onSelectFeed,
    },
    {
      key: 'saved',
      label: 'SAVED',
      icon: Bookmark,
      active: filter === 'saved' || filter === 'history',
      badge: savedCount,
      onClick: onSelectSaved,
    },
    {
      key: 'radar',
      label: 'RADAR',
      icon: Crosshair,
      active: filter === 'radar',
      badge: radarCount,
      onClick: onSelectRadar,
    },
    {
      key: 'tools',
      label: 'TOOLS',
      icon: Wrench,
      active: toolsOpen,
      onClick: onToggleTools,
    },
  ];

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="lg:hidden border-t border-[var(--border)] bg-[var(--surface-solid)]/98 backdrop-blur-xl shadow-[0_-8px_24px_rgba(0,0,0,0.18)] pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="grid grid-cols-4 max-w-[560px] mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              ref={tab.key === 'tools' ? toolsButtonRef : undefined}
              onClick={tab.onClick}
              aria-current={tab.key !== 'tools' && tab.active ? 'page' : undefined}
              aria-expanded={tab.key === 'tools' ? toolsOpen : undefined}
              aria-controls={tab.key === 'tools' ? 'hattys-tools-menu' : undefined}
              aria-label={
                tab.key === 'saved' && tab.badge
                  ? `Saved stories (${tab.badge})`
                  : tab.key === 'radar' && tab.badge
                    ? `My Radar (${tab.badge} matches)`
                    : tab.label
              }
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[56px] w-full px-1 py-1.5 select-none transition-colors cursor-pointer active:bg-black/5 dark:active:bg-white/5 ${
                tab.active
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-b bg-[var(--accent)]" />
              )}
              <span className="relative">
                <Icon className="w-5 h-5" strokeWidth={tab.active ? 2.4 : 1.8} />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-black text-[9px] font-mono font-black flex items-center justify-center leading-none">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-mono font-bold tracking-wider leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
