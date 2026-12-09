import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { X, SlidersHorizontal, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw, Check, Volume2, Pin } from 'lucide-react';
import { AppMode, DashboardSettings } from '../../types';
import { CRYPTO_CATEGORIES, WORLD_CATEGORIES, CRYPTO_FEEDS, WORLD_FEEDS } from '../../config/feeds';
import { getOutletBadge } from '../../utils/classifier';
import { formatVoiceLabel } from '../../utils/speech';

export interface DashboardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: AppMode;
  settings: DashboardSettings;
  onUpdateSettings: (newSettings: DashboardSettings) => void;
  categoryCounts: Record<string, number>;
  voices?: SpeechSynthesisVoice[];
  selectedVoiceUri?: string;
  onChangeVoiceUri?: (uri: string) => void;
}

export function DashboardSettingsModal({
  isOpen,
  onClose,
  mode,
  settings,
  onUpdateSettings,
  categoryCounts,
  voices = [],
  selectedVoiceUri = 'auto',
  onChangeVoiceUri,
}: DashboardSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<AppMode>(mode);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Sync tab to active app mode only when opening the modal (not on background parent ticks)
  useEffect(() => {
    if (isOpen) {
      setActiveTab(mode);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isCrypto = activeTab === 'crypto';
  const baseCategories = isCrypto ? CRYPTO_CATEGORIES : WORLD_CATEGORIES;
  const orderedIds = isCrypto ? settings.cryptoCategories : settings.worldCategories;
  const hiddenSet = new Set(isCrypto ? settings.cryptoHidden : settings.worldHidden);

  const categoriesInOrder = [...baseCategories].sort((a, b) => {
    if (a.id === 'all') return -1;
    if (b.id === 'all') return 1;
    const idxA = orderedIds.indexOf(a.id);
    const idxB = orderedIds.indexOf(b.id);
    if (idxA === -1 && idxB === -1) return 0;
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  const handleMove = (id: string, direction: 'up' | 'down') => {
    const currentList = [...orderedIds];
    const idx = currentList.indexOf(id);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= currentList.length) return;
    if (currentList[targetIdx] === 'all' && direction === 'up') return;

    const [moved] = currentList.splice(idx, 1);
    currentList.splice(targetIdx, 0, moved);

    if (isCrypto) {
      onUpdateSettings({ ...settings, cryptoCategories: currentList });
    } else {
      onUpdateSettings({ ...settings, worldCategories: currentList });
    }
  };

  const handleToggleVisibility = (id: string) => {
    if (id === 'all') return;
    const currentHidden = isCrypto ? [...settings.cryptoHidden] : [...settings.worldHidden];
    const exists = currentHidden.includes(id);
    const updatedHidden = exists
      ? currentHidden.filter(x => x !== id)
      : [...currentHidden, id];

    if (isCrypto) {
      onUpdateSettings({ ...settings, cryptoHidden: updatedHidden });
    } else {
      onUpdateSettings({ ...settings, worldHidden: updatedHidden });
    }
  };

  const handleResetDefaults = () => {
    onUpdateSettings({
      ...settings,
      cryptoCategories: CRYPTO_CATEGORIES.map(c => c.id),
      cryptoHidden: [],
      worldCategories: WORLD_CATEGORIES.map(c => c.id),
      worldHidden: [],
      showAssetTags: true,
      cardDensity: 'comfortable',
      pinnedSources: [],
      mutedSources: [],
      dimReadArticles: true,
    });
  };

  const activeFeedsList = isCrypto ? CRYPTO_FEEDS : WORLD_FEEDS;
  const pinnedList = Array.isArray(settings.pinnedSources) ? settings.pinnedSources : [];
  const mutedList = Array.isArray(settings.mutedSources) ? settings.mutedSources : [];
  const pinnedSet = new Set(pinnedList.map(s => s.toLowerCase()));
  const mutedSet = new Set(mutedList.map(s => s.toLowerCase()));

  const handleTogglePinPublisher = (srcName: string) => {
    const lower = srcName.toLowerCase();
    const isPinned = pinnedSet.has(lower);
    const nextPinned = isPinned
      ? pinnedList.filter(s => s.toLowerCase() !== lower)
      : [...pinnedList, srcName];
    // If pinning a muted source, automatically unmute it
    const nextMuted = !isPinned ? mutedList.filter(s => s.toLowerCase() !== lower) : mutedList;
    onUpdateSettings({
      ...settings,
      pinnedSources: nextPinned,
      mutedSources: nextMuted,
    });
  };

  const handleToggleMutePublisher = (srcName: string) => {
    const lower = srcName.toLowerCase();
    const isMuted = mutedSet.has(lower);
    const nextMuted = isMuted
      ? mutedList.filter(s => s.toLowerCase() !== lower)
      : [...mutedList, srcName];
    // If muting a pinned source, automatically unpin it
    const nextPinned = !isMuted ? pinnedList.filter(s => s.toLowerCase() !== lower) : pinnedList;
    onUpdateSettings({
      ...settings,
      pinnedSources: nextPinned,
      mutedSources: nextMuted,
    });
  };

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-4 overflow-hidden overscroll-none select-none">
      <div className="fixed inset-0 bg-black/85 backdrop-blur-md cursor-pointer" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 15 }}
        className="tap-surface relative w-full max-w-lg bg-[var(--surface-solid)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90dvh] select-text"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="p-2 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 text-[var(--accent)] shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display tracking-wide text-[var(--ink)] truncate">
                PERSONALIZED DASHBOARD
              </h2>
              <p className="text-[10px] sm:text-[11px] font-mono text-[var(--ink-muted)] truncate">
                CUSTOMIZE FEED CATEGORIES, ASSET TAGGING & DISPLAY
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dashboard Settings"
            className="shrink-0 w-10 h-10 rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/20 dark:hover:bg-white/20 active:scale-95 text-[var(--ink)] flex items-center justify-center transition-all cursor-pointer border border-[var(--border)] shadow-sm touch-manipulation z-30"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain touch-scroll space-y-5 flex-1 touch-pan-y scrollbar-thin">
          {/* Mode Tabs */}
          <div className="flex items-center p-1 bg-[var(--bg)] border border-[var(--border)] rounded-xl">
            <button
              onClick={() => setActiveTab('crypto')}
              className={`flex-1 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'crypto'
                  ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>⚡</span>
              <span>CRYPTO<span className="hidden sm:inline"> CATEGORIES</span></span>
            </button>
            <button
              onClick={() => setActiveTab('world')}
              className={`flex-1 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'world'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>🌐</span>
              <span>WORLD WIRE<span className="hidden sm:inline"> CATEGORIES</span></span>
            </button>
          </div>

          {/* Section: Category Visibility & Order */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="text-xs font-mono font-bold text-[var(--ink)] uppercase flex items-center gap-1.5">
                <span>FEED CATEGORY PILLS & REORDER</span>
              </label>
              <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                USE ARROWS TO REORDER
              </span>
            </div>

            <div className="space-y-1.5 bg-[var(--bg)] p-2 rounded-xl border border-[var(--border)] max-h-56 overflow-y-auto touch-scroll">
              {categoriesInOrder.map((cat, idx) => {
                const isHidden = hiddenSet.has(cat.id);
                const isAll = cat.id === 'all';
                const count = categoryCounts[cat.id] ?? 0;

                return (
                  <div
                    key={cat.id}
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs font-mono transition-all ${
                      isHidden
                        ? 'opacity-50 bg-black/5 dark:bg-white/5 border-transparent'
                        : 'bg-[var(--surface-solid)] border-[var(--border)] shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm shrink-0">{cat.icon}</span>
                      <span className="font-bold text-[var(--ink)] truncate">{cat.label}</span>
                      {activeTab === mode && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full leading-none bg-black/10 dark:bg-white/10 text-[var(--ink-muted)] shrink-0">
                          {count}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isAll && (
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={() => handleMove(cat.id, 'up')}
                            disabled={idx <= 1}
                            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[var(--ink-muted)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleMove(cat.id, 'down')}
                            disabled={idx === categoriesInOrder.length - 1}
                            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[var(--ink-muted)] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {isAll ? (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          LOCKED
                        </span>
                      ) : (
                        <button
                          onClick={() => handleToggleVisibility(cat.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                            isHidden
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                          }`}
                        >
                          {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{isHidden ? 'HIDDEN' : 'SHOWN'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Verified Source Directory (Pin / Mute Publishers) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
              <label className="text-xs font-mono font-bold text-[var(--ink)] uppercase flex items-center gap-1.5">
                <span>VERIFIED SOURCE DIRECTORY ({activeFeedsList.length} OUTLETS)</span>
              </label>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="text-amber-400 font-bold">{pinnedList.length} PINNED</span>
                <span className="text-[var(--ink-muted)]">•</span>
                <span className="text-rose-400 font-bold">{mutedList.length} MUTED</span>
                {(pinnedList.length > 0 || mutedList.length > 0) && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, pinnedSources: [], mutedSources: [] })}
                    className="underline text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer ml-1"
                  >
                    CLEAR
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 bg-[var(--bg)] p-2 rounded-xl border border-[var(--border)] max-h-48 overflow-y-auto touch-scroll">
              {activeFeedsList.map((feed) => {
                const lower = feed.n.toLowerCase();
                const isPinned = pinnedSet.has(lower);
                const isMuted = mutedSet.has(lower);
                const badge = getOutletBadge(feed.n);

                return (
                  <div
                    key={feed.n}
                    className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-xs font-mono transition-all ${
                      isMuted
                        ? 'opacity-50 bg-black/5 dark:bg-white/5 border-transparent'
                        : isPinned
                          ? 'bg-amber-500/10 border-amber-500/40 shadow-xs'
                          : 'bg-[var(--surface-solid)] border-[var(--border)] shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm shrink-0">{badge.flag}</span>
                      <span className="font-bold text-[var(--ink)] truncate">{feed.n}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded uppercase bg-black/10 dark:bg-white/10 text-[var(--ink-muted)] shrink-0">
                        {feed.tier === 'extended' ? 'ROTATING' : 'CORE'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePinPublisher(feed.n)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                          isPinned
                            ? 'bg-amber-500 text-black border-amber-400'
                            : 'bg-black/5 dark:bg-white/5 text-[var(--ink-muted)] border-[var(--border)] hover:text-amber-400 hover:border-amber-500/40'
                        }`}
                        title={isPinned ? `Unpin ${feed.n}` : `Pin ${feed.n} to prioritize in feed`}
                      >
                        <Pin className={`w-3 h-3 ${isPinned ? 'fill-black' : ''}`} />
                        <span>{isPinned ? 'PINNED' : 'PIN'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleMutePublisher(feed.n)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                          isMuted
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/35 hover:bg-rose-500/25'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                        }`}
                        title={isMuted ? `Unmute ${feed.n}` : `Mute ${feed.n}`}
                      >
                        {isMuted ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{isMuted ? 'MUTED' : 'ON'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Live Asset Mention Tagging Toggle */}
          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm">🏷️</span>
                <span className="text-xs font-mono font-bold text-[var(--ink)]">
                  ASSET MENTION TAGGING
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold leading-none bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  AUTO
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] mt-1 leading-snug">
                Detects $BTC, $ETH, $NVDA, Gold, and Oil mentions in headlines with delayed price & 24h change chips. 1-click filters all matching articles.
              </p>
            </div>
            <button
              onClick={() => onUpdateSettings({ ...settings, showAssetTags: !settings.showAssetTags })}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border shrink-0 self-start sm:self-center transition-all cursor-pointer ${
                settings.showAssetTags
                  ? 'bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20'
                  : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)] border-[var(--border)]'
              }`}
            >
              {settings.showAssetTags ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          {/* Section: Dim Already-Read Dispatches Toggle */}
          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm">👀</span>
                <span className="text-xs font-mono font-bold text-[var(--ink)]">
                  DIM ALREADY-READ DISPATCHES
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] mt-1 leading-snug">
                Gently dims stories you have already opened and tags them with a ✓ READ badge so unread breaking stories stand out.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, dimReadArticles: !(settings.dimReadArticles ?? true) })}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold border shrink-0 self-start sm:self-center transition-all cursor-pointer ${
                (settings.dimReadArticles ?? true)
                  ? 'bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20'
                  : 'bg-black/10 dark:bg-white/10 text-[var(--ink-muted)] border-[var(--border)]'
              }`}
            >
              {(settings.dimReadArticles ?? true) ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          {/* Section: Card Density */}
          <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm">📐</span>
                <span className="text-xs font-mono font-bold text-[var(--ink)]">
                  CARD STREAM DENSITY
                </span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                Standard gives full editorial presentation; Compact provides high-density market terminal layout.
              </p>
            </div>
            <div className="flex items-center gap-1 bg-[var(--surface-solid)] p-1 rounded-lg border border-[var(--border)] shrink-0 self-start sm:self-center font-mono text-[10px]">
              <button
                onClick={() => onUpdateSettings({ ...settings, cardDensity: 'comfortable' })}
                className={`px-2 py-1 rounded font-bold transition-all cursor-pointer ${
                  settings.cardDensity === 'comfortable'
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                STANDARD
              </button>
              <button
                onClick={() => onUpdateSettings({ ...settings, cardDensity: 'compact' })}
                className={`px-2 py-1 rounded font-bold transition-all cursor-pointer ${
                  settings.cardDensity === 'compact'
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                COMPACT
              </button>
            </div>
          </div>

          {/* Section: Audio Brief Narrator Voice */}
          {onChangeVoiceUri && voices.length > 0 && (
            <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-mono font-bold text-[var(--ink)]">
                    AUDIO BRIEF NARRATOR VOICE
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                  Select which system voice reads your 60-Second Brief and Saved Queue aloud.
                </p>
              </div>
              <select
                value={selectedVoiceUri}
                onChange={(e) => onChangeVoiceUri(e.target.value)}
                aria-label="Select narrator voice"
                className="text-xs font-mono font-semibold bg-[var(--surface-solid)] text-[var(--ink)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 max-w-full sm:max-w-[190px] truncate outline-none cursor-pointer hover:border-emerald-500/40 shrink-0"
              >
                <option value="auto">Auto (Best Natural)</option>
                {voices.slice(0, 18).map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {formatVoiceLabel(v)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3">
          <button
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded-xl text-xs font-mono text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Restore all default categories and order"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>RESET DEFAULTS</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-mono font-bold text-white bg-gradient-to-r from-red-600 to-blue-600 hover:opacity-95 shadow-lg flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>APPLY & CLOSE</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
