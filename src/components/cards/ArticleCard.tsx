import React, { memo, useMemo, useState } from 'react';
import {
  Clock,
  Bookmark,
  Share2,
  Check,
  ExternalLink,
  ShieldCheck,
  Flame,
  BookOpen,
  Camera,
  TrendingUp,
  TrendingDown,
  GitCommitHorizontal,
  Pin,
  EyeOff,
  Eye,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Article, AppMode, DashboardSettings } from '../../types';
import { CardImage } from './CardImage';
import { detectAssetsInArticle, detectStoryImpact, getOutletBadge, isGlobalBlindspot } from '../../utils/classifier';
import { getBrokeFirstInfo, getCoverageVelocityInfo, buildArticleTakeaways } from '../../utils/clustering';
import { formatTimeAgo } from '../../utils/formatters';
import { CRYPTO_CATEGORIES, WORLD_CATEGORIES } from '../../config/feeds';
import { computeStoryPulse, PulseVote } from '../../utils/communityPulse';

interface ArticleCardProps {
  article: Article;
  mode: AppMode;
  idx: number;
  isDark: boolean;
  isSaved: boolean;
  isRead?: boolean;
  isNew: boolean;
  isHero?: boolean;
  isFocused?: boolean;
  isPinnedSource?: boolean;
  showBlindspotBadge?: boolean;
  copiedId: string | null;
  dashboardSettings: DashboardSettings;
  marketQuotes: Record<string, { price: number; change24h: number; formatted: string }>;
  relatedSources: Article[];
  searchQuery: string;
  userVote: PulseVote | null;
  liveCrowd?: { up: number; down: number } | null;
  onVotePulse: (articleId: string, vote: PulseVote) => void;
  onOpenSnapshot: (article: Article) => void;
  onToggleSave: (article: Article) => void;
  onCopyLink: (id: string, link: string) => void;
  onSetQuery: (q: string | ((prev: string) => string)) => void;
  onOpenPerspective: (article: Article, related: Article[], initialTab?: 'compare' | 'timeline') => void;
  onOpenArticle: (article: Article) => void;
  onTogglePinSource?: (src: string) => void;
  onMuteSource?: (src: string) => void;
}

export const ArticleCard = memo(function ArticleCard({
  article,
  mode,
  idx,
  isDark,
  isSaved,
  isRead = false,
  isNew,
  isHero = false,
  isFocused = false,
  isPinnedSource = false,
  showBlindspotBadge = false,
  copiedId,
  dashboardSettings,
  marketQuotes,
  relatedSources,
  searchQuery,
  userVote,
  liveCrowd = null,
  onVotePulse,
  onOpenSnapshot,
  onToggleSave,
  onCopyLink,
  onSetQuery,
  onOpenPerspective,
  onOpenArticle,
  onTogglePinSource,
  onMuteSource,
}: ArticleCardProps) {
  const cardMode = article.mode || mode;
  const cardCategories = cardMode === 'world' ? WORLD_CATEGORIES : CRYPTO_CATEGORIES;
  const categoryConfig = cardCategories.find(c => c.id === article.primaryCat) || cardCategories[0];
  const badgeClass = categoryConfig.badgeClass || (cardMode === 'world' ? 'badge-world-top' : 'badge-all');

  // Feature 4: Story Impact Classification
  const storyImpact = useMemo(() => detectStoryImpact(article.title, article.snippet), [article.title, article.snippet]);

  // Feature 5: Outlet Country & Wire Desk Metas
  const outlet = useMemo(() => getOutletBadge(article.src), [article.src]);

  // "Broke First" Attribution across clustered wires
  const brokeFirst = useMemo(
    () => getBrokeFirstInfo(article, relatedSources),
    [article, relatedSources]
  );

  // Global Blindspot Indicator (non-US international story missed by US domestic wires)
  const blindspot = useMemo(
    () => cardMode === 'world' && (showBlindspotBadge || relatedSources.length > 0) && isGlobalBlindspot(article, relatedSources),
    [cardMode, showBlindspotBadge, article, relatedSources]
  );

  // Detected financial asset tags (only re-runs when article or quotes update; crypto-only in Crypto mode)
  const detectedAssets = useMemo(
    () => (dashboardSettings.showAssetTags ? detectAssetsInArticle(article.title, article.snippet, marketQuotes, cardMode) : []),
    [dashboardSettings.showAssetTags, article.title, article.snippet, marketQuotes, cardMode]
  );

  // Feature 3: Community Sentiment Pulse (real cross-user votes only — never synthesised)
  const pulse = useMemo(
    () => computeStoryPulse(article, cardMode, userVote, liveCrowd),
    [article, cardMode, userVote, liveCrowd]
  );

  // Feature 4B: Coverage Velocity Meter across independent outlets & regional desks
  const coverageVelocity = useMemo(
    () => getCoverageVelocityInfo(article, relatedSources),
    [article, relatedSources]
  );

  // Feature 5: Inline 3-Bullet TL;DR Quick Expand State
  const [showInlineTldr, setShowInlineTldr] = useState(false);
  const inlineTakeaways = useMemo(
    () => (showInlineTldr ? buildArticleTakeaways(article, relatedSources, cardMode, marketQuotes) : []),
    [showInlineTldr, article, relatedSources, cardMode, marketQuotes]
  );

  const shouldDimRead = isRead && (dashboardSettings.dimReadArticles ?? true) && !isFocused;

  return (
    <article
      data-article-idx={idx}
      className={`card group transition-all ${
        isHero ? 'lg:col-span-2 sm:col-span-2 shadow-2xl border-[var(--accent)]/35' : 'col-span-1'
      } ${
        isFocused
          ? 'ring-2 ring-[var(--accent)] border-[var(--accent)] shadow-[0_0_24px_rgba(239,68,68,0.22)]'
          : shouldDimRead
            ? 'opacity-70 hover:opacity-100'
            : ''
      }`}
    >
      <div
        onClick={() => onOpenArticle(article)}
        className={`relative overflow-hidden w-full cursor-pointer ${isHero ? 'h-[240px] sm:h-[280px]' : dashboardSettings.cardDensity === 'compact' ? 'h-[140px]' : 'h-[180px]'} bg-[#0c0c10]`}
      >
        <CardImage article={article} mode={cardMode} priority={idx < 4} />
        
        {/* Feature 3B: Strict 2-Badge Image Overlay Limit (Primary Category/Lead + 1 Top Priority Signal Badge) */}
        <div className="absolute top-2.5 left-2.5 right-24 flex items-center gap-1.5 flex-nowrap overflow-hidden pointer-events-none">
          {isHero ? (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-black tracking-wider uppercase bg-[var(--accent)] text-white shadow-lg flex items-center gap-1 shrink-0">
              <Flame className="w-3 h-3 fill-white" />
              LEAD
            </span>
          ) : (
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-black/80 shrink-0 ${badgeClass}`}>
              {categoryConfig.label}
            </span>
          )}
          {isFocused ? (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black tracking-wider uppercase bg-[var(--accent)] text-white shadow-md shrink-0">
              ⏎ READ
            </span>
          ) : storyImpact ? (
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-black tracking-wider uppercase bg-black/80 border truncate ${storyImpact.badgeClass}`}>
              {storyImpact.label}
            </span>
          ) : blindspot ? (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black tracking-wider uppercase bg-black/85 text-amber-400 border border-amber-500/40 flex items-center gap-1 shrink-0">
              <Eye className="w-2.5 h-2.5" />
              <span>BLINDSPOT</span>
            </span>
          ) : null}
        </div>

        {/* Top-right Action Buttons (Bookmark, Snapshot & Copy Link — shown on hover on desktop) */}
        <div
          className="absolute top-2.5 right-2.5 flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleSave(article)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-opacity cursor-pointer ${
              isSaved
                ? 'bg-amber-500 text-black opacity-100 shadow-lg shadow-amber-500/30'
                : 'bg-black/80 hover:bg-black text-gray-200 hover:text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100'
            }`}
            title={isSaved ? 'Remove from Read-Later Queue' : 'Save to Read-Later Queue'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-black' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenSnapshot(article)}
            className="w-10 h-10 rounded-full bg-black/80 hover:bg-black text-gray-200 hover:text-white flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
            title="Generate Shareable Terminal Snapshot Card (P)"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onCopyLink(article.id, article.link)}
            className="w-10 h-10 rounded-full bg-black/80 hover:bg-black text-gray-200 hover:text-white flex items-center justify-center transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
            title="Copy Article Link"
          >
            {copiedId === article.id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="cb">
        <div>
          {/* Source & Date line with Feature 3B: Ultra-Clean 2-Badge Limit (Outlet + max 1 status pill; Pin/Mute tucked on hover) */}
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-muted)] mb-1.5 gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className={`font-bold tracking-wide flex items-center gap-1.5 min-w-0 ${cardMode === 'world' ? 'text-blue-500 dark:text-blue-400' : 'text-[var(--accent)]'}`}>
                <span className="text-xs shrink-0" title={`${outlet.region} Wire Desk`}>{outlet.flag}</span>
                <span className="truncate">{outlet.name.toUpperCase()}</span>
              </span>

              {isPinnedSource ? (
                <span
                  className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8.5px] font-mono font-black bg-amber-500/15 text-amber-400 border border-amber-500/35 shrink-0"
                  title={`${article.src} is pinned to the top of your recency brackets`}
                >
                  ★ PINNED
                </span>
              ) : brokeFirst?.isCurrentArticle ? (
                <span
                  className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8.5px] font-mono font-black bg-amber-500/15 text-amber-500 dark:text-amber-300 border border-amber-500/35 shrink-0"
                  title={`${outlet.name} broke this story first among matched wires`}
                >
                  ⚡ BROKE 1ST
                </span>
              ) : null}

              {(onTogglePinSource || onMuteSource) && (
                <div className="inline-flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0 ml-0.5">
                  {onTogglePinSource && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePinSource(article.src);
                      }}
                      aria-label={isPinnedSource ? `Unpin ${article.src}` : `Pin ${article.src}`}
                      className={`p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ${
                        isPinnedSource ? 'text-amber-400' : 'text-[var(--ink-muted)] hover:text-amber-400'
                      }`}
                      title={isPinnedSource ? `Unpin ${article.src}` : `Pin ${article.src} to prioritize in feed`}
                    >
                      <Pin className={`w-3 h-3 ${isPinnedSource ? 'fill-amber-400' : ''}`} />
                    </button>
                  )}
                  {onMuteSource && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMuteSource(article.src);
                      }}
                      aria-label={`Mute ${article.src}`}
                      className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-[var(--ink-muted)] hover:text-rose-400 transition-colors cursor-pointer"
                      title={`Mute ${article.src} (manage muted sources inside Customize)`}
                    >
                      <EyeOff className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <span className="flex items-center gap-1 shrink-0 ml-1" title={article.date.getTime() ? article.date.toLocaleString() : 'Publication time unavailable'}>
              {isRead ? (
                <span
                  className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8.5px] font-mono font-bold bg-black/10 dark:bg-white/10 text-[var(--ink-muted)] shrink-0"
                  title="Already read"
                >
                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                  <span>READ</span>
                </span>
              ) : (
                isNew && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title="New since last check-in" />
              )}
              <Clock className="w-3 h-3 opacity-60" />
              {formatTimeAgo(article.date)}
            </span>
          </div>

          {/* Headline */}
          <h2 
            className={`ct text-[var(--ink)] hover:text-[var(--accent)] transition-colors leading-snug font-bold ${
              isHero ? 'text-base sm:text-xl font-display line-clamp-2 min-h-[3.2rem] mb-2' : 'line-clamp-2 min-h-[2.85rem] mb-2'
            }`} 
            title={article.title}
          >
            <button
              type="button"
              onClick={() => onOpenArticle(article)}
              className="text-left min-h-10 hover:underline decoration-1 underline-offset-2 cursor-pointer"
            >
              {article.title}
            </button>
          </h2>

          {/* Live Asset Mention Tagging (Calmer 2-chip limit at rest) */}
          {detectedAssets.length > 0 && (
            <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden mb-2">
              {detectedAssets.slice(0, 2).map(asset => {
                const isUp = (asset.change24h ?? 0) >= 0;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onSetQuery(prev => prev.toLowerCase() === asset.symbol.toLowerCase() ? '' : asset.symbol);
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 min-h-10 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer shrink-0 ${
                      searchQuery.toLowerCase() === asset.symbol.toLowerCase()
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                        : isDark 
                          ? 'bg-white/5 hover:bg-white/10 border-white/10 hover:border-white/25 text-white' 
                          : 'bg-black/5 hover:bg-black/10 border-black/10 hover:border-black/25 text-slate-800'
                    }`}
                    title={`Click to filter stories for ${asset.name} (${asset.symbol})`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: asset.color }} />
                    <span>${asset.symbol}</span>
                    {asset.formatted && (
                      <span className="opacity-80 font-normal">{asset.formatted}</span>
                    )}
                    {typeof asset.change24h === 'number' && (
                      <span className={`text-[9px] font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isUp ? '▲' : '▼'}{Math.abs(asset.change24h).toFixed(1)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Normalized Snippet with 2-line clamp & balanced height */}
          <p className="text-xs text-[var(--ink-muted)] line-clamp-2 min-h-[2.4rem] mb-2.5 leading-relaxed">
            {article.snippet || `Verified intelligence report dispatch from ${article.src}. Tap below to read the complete wire coverage.`}
          </p>
        </div>

        <div className="mt-auto">
          {/* Feature 5: Expandable Inline 3-Bullet TL;DR Summary Box */}
          {showInlineTldr && inlineTakeaways.length > 0 && (
            <div
              className={`mb-2.5 p-2.5 rounded-xl border text-[11px] leading-relaxed space-y-1.5 ${
                isDark
                  ? 'bg-black/35 border-[var(--accent)]/35 text-slate-200'
                  : 'bg-slate-50 border-[var(--accent)]/30 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-[9.5px] font-mono font-black uppercase tracking-wider text-[var(--accent)] pb-1 border-b border-[var(--border)]/60">
                <span className="flex items-center gap-1">
                  <Zap className="w-3 h-3 fill-current" />
                  <span>10-SECOND KEY TAKEAWAYS</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowInlineTldr(false)}
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  HIDE
                </button>
              </div>
              <ul className="space-y-1 list-none pl-0">
                {inlineTakeaways.map((bullet, bIdx) => (
                  <li key={bIdx} className="flex items-start gap-1.5">
                    <span className="text-[var(--accent)] font-mono font-black text-[10px] mt-0.5">•</span>
                    <span className="line-clamp-2">{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Feature 4B: Visual Coverage Velocity Meter & 1-Line Multi-Outlet Consensus Bar */}
          {relatedSources.length > 0 && coverageVelocity && (
            <div
              className={`px-2 py-1.5 rounded-lg border mb-2.5 flex items-center justify-between gap-1.5 transition-all ${
                isDark ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50/80 border-emerald-300'
              }`}
              title={`Coverage Velocity: ${coverageVelocity.outletCount} outlets across ${coverageVelocity.regionCount} desks (${relatedSources.map(r => r.src).join(', ')})`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                {/* Visual 5-Bar Coverage Velocity Meter */}
                <div
                  className="inline-flex items-center gap-0.5 shrink-0"
                  aria-label={`Coverage meter ${coverageVelocity.filledSegments} of ${coverageVelocity.totalSegments}`}
                >
                  {Array.from({ length: coverageVelocity.totalSegments }).map((_, sIdx) => (
                    <span
                      key={sIdx}
                      className={`w-1 h-2.5 rounded-xs ${
                        sIdx < coverageVelocity.filledSegments
                          ? 'bg-emerald-400'
                          : isDark
                            ? 'bg-white/15'
                            : 'bg-black/15'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[9.5px] font-mono font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider whitespace-nowrap">
                  {coverageVelocity.outletCount} WIRES
                  {coverageVelocity.regionCount > 1 && (
                    <span className="hidden 2xl:inline"> • {coverageVelocity.regionCount} REGIONS</span>
                  )}
                </span>
                {brokeFirst && !brokeFirst.isCurrentArticle && (
                  <span
                    className="hidden 2xl:inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded text-[8.5px] font-mono font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/35 truncate"
                    title={`First reported by ${brokeFirst.outlet}${brokeFirst.leadMinutes > 0 ? ` (${brokeFirst.leadMinutes}m earlier)` : ''}`}
                  >
                    <Zap className="w-2.5 h-2.5 fill-current shrink-0" />
                    <span className="truncate">1ST: {brokeFirst.outlet}</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenPerspective(article, relatedSources, 'timeline')}
                  className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 min-h-10 min-w-10 rounded bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 text-[var(--ink)] transition-all cursor-pointer flex items-center justify-center gap-0.5"
                  title="View chronological Developing Story Timeline"
                >
                  <GitCommitHorizontal className="w-2.5 h-2.5 text-emerald-400" />
                  <span className="hidden sm:inline lg:hidden 2xl:inline">TIMELINE</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPerspective(article, relatedSources, 'compare')}
                  className={`text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 min-h-10 rounded transition-all cursor-pointer flex items-center gap-0.5 active:scale-95 touch-manipulation ${
                    cardMode === 'world'
                      ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm shadow-blue-500/20'
                      : 'bg-red-600 hover:bg-red-500 text-white shadow-sm shadow-red-500/20'
                  }`}
                  title="Compare coverage and headline framing across outlets side-by-side"
                >
                  <span>COMPARE</span>
                  <span className="font-sans text-[10px]">⇄</span>
                </button>
              </div>
            </div>
          )}

          {/* Calmer, Faster-to-Scan Card Footer: Crisp READ + TL;DR Primary Actions, Secondary Vote & Source Gently Revealed on Hover */}
          <div className="flex items-center gap-1 pt-2.5 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => onOpenArticle(article)}
              className="rbtn flex-1 min-w-[74px] min-h-10 cursor-pointer !px-2"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">READ</span>
            </button>

            {/* Feature 5: 1-Tap Inline 3-Bullet TL;DR Button */}
            <button
              type="button"
              onClick={() => setShowInlineTldr(prev => !prev)}
              aria-expanded={showInlineTldr}
              className={`px-2 py-2 min-h-10 rounded-lg border font-mono text-[10px] font-bold flex items-center gap-0.5 transition-all cursor-pointer shrink-0 ${
                showInlineTldr
                  ? 'bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)] shadow-sm'
                  : 'border-[var(--border)] bg-black/5 dark:bg-white/[0.04] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]/40'
              }`}
              title="Toggle 3-Bullet 10-Second TL;DR Summary directly on card"
            >
              <Zap className="w-3 h-3 text-amber-400 shrink-0" />
              <span>TL;DR</span>
              {showInlineTldr ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {/* Compact Dual Vote Pill (Subtle at rest, crisp on hover or when voted) */}
            <div
              className={`inline-flex items-center rounded-lg border border-[var(--border)] bg-black/5 dark:bg-white/[0.04] p-0.5 text-[10px] font-mono shrink-0 transition-opacity ${
                pulse.userVote ? 'opacity-100' : 'opacity-85 sm:opacity-45 sm:group-hover:opacity-100 focus-within:opacity-100'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onVotePulse(article.id, 'up')}
                className={`px-1.5 py-1 min-h-10 min-w-9 sm:min-w-0 rounded-md flex items-center justify-center gap-0.5 font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  pulse.userVote === 'up'
                    ? 'bg-emerald-500/25 text-emerald-400'
                    : 'text-emerald-500/90 dark:text-emerald-400/90 hover:bg-emerald-500/15'
                }`}
                title={pulse.hasVotes ? `Vote ${pulse.upLabel} (${pulse.upVotes} of ${pulse.totalVotes} votes)` : `Vote ${pulse.upLabel} — no crowd votes yet`}
              >
                <TrendingUp className="w-3 h-3 shrink-0" />
                <span>{pulse.hasVotes ? `${pulse.upPct}%` : '—'}</span>
              </button>
              <button
                type="button"
                onClick={() => onVotePulse(article.id, 'down')}
                className={`px-1.5 py-1 min-h-10 min-w-9 sm:min-w-0 rounded-md flex items-center justify-center gap-0.5 font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  pulse.userVote === 'down'
                    ? 'bg-rose-500/25 text-rose-400'
                    : 'text-rose-500/90 dark:text-rose-400/90 hover:bg-rose-500/15'
                }`}
                title={pulse.hasVotes ? `Vote ${pulse.downLabel} (${pulse.downVotes} of ${pulse.totalVotes} votes)` : `Vote ${pulse.downLabel} — no crowd votes yet`}
              >
                <span>{pulse.hasVotes ? `${pulse.downPct}%` : '—'}</span>
                <TrendingDown className="w-3 h-3 shrink-0" />
              </button>
            </div>

            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-2 min-h-10 min-w-9 rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]/40 transition-all flex items-center justify-center shrink-0 opacity-85 sm:opacity-35 sm:group-hover:opacity-100 focus-visible:opacity-100"
              title={`Open original article on ${outlet.name}`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
});
