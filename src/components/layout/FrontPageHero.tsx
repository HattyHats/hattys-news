import React, { memo } from 'react';
import {
  Flame,
  Clock,
  Bookmark,
  Camera,
  Share2,
  Check,
  ShieldCheck,
  BookOpen,
  GitCommitHorizontal,
  Zap,
  Eye,
  ExternalLink,
} from 'lucide-react';
import { Article, AppMode, DashboardSettings } from '../../types';
import { CardImage } from '../cards/CardImage';
import { detectAssetsInArticle, detectStoryImpact, getOutletBadge, isGlobalBlindspot } from '../../utils/classifier';
import { getBrokeFirstInfo, getCoverageVelocityInfo } from '../../utils/clustering';
import { formatTimeAgo } from '../../utils/formatters';
import { CRYPTO_CATEGORIES, WORLD_CATEGORIES } from '../../config/feeds';

const EMPTY_RELATED: Article[] = [];

interface FrontPageHeroProps {
  leadArticle: Article;
  developingArticles: Article[];
  mode: AppMode;
  isDark: boolean;
  savedIds: Set<string>;
  readIds: Set<string>;
  lastVisitTime: number;
  copiedId: string | null;
  focusedIdx: number | null;
  dashboardSettings: DashboardSettings;
  marketQuotes: Record<string, { price: number; change24h: number; formatted: string }>;
  clusterMap: Map<string, Article[]>;
  searchQuery: string;
  onOpenArticle: (article: Article) => void;
  onToggleSave: (article: Article) => void;
  onCopyLink: (id: string, link: string) => void;
  onOpenSnapshot: (article: Article) => void;
  onOpenPerspective: (article: Article, related: Article[], initialTab?: 'compare' | 'timeline') => void;
  onSetQuery: (q: string | ((prev: string) => string)) => void;
}

export const FrontPageHero = memo(function FrontPageHero({
  leadArticle,
  developingArticles,
  mode,
  isDark,
  savedIds,
  readIds,
  lastVisitTime,
  copiedId,
  focusedIdx,
  dashboardSettings,
  marketQuotes,
  clusterMap,
  searchQuery,
  onOpenArticle,
  onToggleSave,
  onCopyLink,
  onOpenSnapshot,
  onOpenPerspective,
  onSetQuery,
}: FrontPageHeroProps) {
  const leadMode = leadArticle.mode || mode;
  const categories = leadMode === 'world' ? WORLD_CATEGORIES : CRYPTO_CATEGORIES;
  const leadCat = categories.find(c => c.id === leadArticle.primaryCat) || categories[0];
  const leadOutlet = getOutletBadge(leadArticle.src);
  const leadRelated = clusterMap.get(leadArticle.id) || EMPTY_RELATED;
  const leadVelocity = getCoverageVelocityInfo(leadArticle, leadRelated);
  const leadBrokeFirst = getBrokeFirstInfo(leadArticle, leadRelated);
  const leadImpact = detectStoryImpact(leadArticle.title, leadArticle.snippet);
  const leadBlindspot = leadMode === 'world' && leadRelated.length > 0 && isGlobalBlindspot(leadArticle, leadRelated);
  const leadAssets = dashboardSettings.showAssetTags
    ? detectAssetsInArticle(leadArticle.title, leadArticle.snippet, marketQuotes, leadMode)
    : [];
  const leadSaved = savedIds.has(leadArticle.id);
  const leadIsNew = leadArticle.date.getTime() > lastVisitTime;
  const leadFocused = focusedIdx === 0;

  return (
    <section
      aria-label="Front Page Lead Story and Developing Wire"
      className="mb-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      {/* LEFT (60%): Flagship Lead Story Hero */}
      <article
        data-article-idx={0}
        className={`lg:col-span-7 group rounded-2xl border overflow-hidden flex flex-col transition-all ${
          leadFocused
            ? 'ring-2 ring-[var(--accent)] border-[var(--accent)] shadow-[0_0_28px_rgba(239,68,68,0.25)]'
            : mode === 'world'
              ? isDark
                ? 'bg-[var(--surface-solid)] border-blue-500/30 hover:border-blue-400/60 shadow-2xl'
                : 'bg-white border-blue-200 hover:border-blue-400 shadow-lg'
              : isDark
                ? 'bg-[var(--surface-solid)] border-red-500/30 hover:border-red-400/60 shadow-2xl'
                : 'bg-white border-red-200 hover:border-red-400 shadow-lg'
        }`}
      >
        {/* Crisp Hero Photo */}
        <div
          onClick={() => onOpenArticle(leadArticle)}
          className="relative w-full h-[220px] sm:h-[290px] lg:h-[310px] overflow-hidden bg-[#0c0c10] cursor-pointer shrink-0"
        >
          <CardImage article={leadArticle} mode={leadMode} priority={true} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

          {/* Top-Left Editorial Badges (right-28 prevents touching Save/Snapshot/Share icons on 390px mobile) */}
          <div className="absolute top-3 left-3 right-28 flex items-center gap-1.5 flex-wrap pointer-events-none">
            <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-black tracking-wider uppercase bg-[var(--accent)] text-white shadow-lg flex items-center gap-1">
              <Flame className="w-3 h-3 fill-white" />
              <span>FRONT PAGE LEAD</span>
            </span>
            {leadImpact ? (
              <span className={`px-2 py-0.5 rounded-md text-[9.5px] font-mono font-black tracking-wider uppercase bg-black/80 border ${leadImpact.badgeClass}`}>
                {leadImpact.label}
              </span>
            ) : leadBlindspot ? (
              <span className="px-2 py-0.5 rounded-md text-[9.5px] font-mono font-black tracking-wider uppercase bg-black/85 text-amber-400 border border-amber-500/40 flex items-center gap-1">
                <Eye className="w-3 h-3" />
                <span>BLINDSPOT</span>
              </span>
            ) : (
              <span className={`px-2 py-0.5 rounded-md text-[9.5px] font-mono font-bold uppercase bg-black/75 ${leadCat.badgeClass || 'badge-all'}`}>
                {leadCat.label}
              </span>
            )}
          </div>

          {/* Top-Right Quick Actions */}
          <div
            className="absolute top-3 right-3 flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onToggleSave(leadArticle)}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                leadSaved
                  ? 'bg-amber-500 text-black shadow-lg'
                  : 'bg-black/75 hover:bg-black text-gray-200 hover:text-white'
              }`}
              title={leadSaved ? 'Remove from Saved' : 'Save Lead Story'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${leadSaved ? 'fill-black' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onOpenSnapshot(leadArticle)}
              className="w-8 h-8 rounded-full bg-black/75 hover:bg-black text-gray-200 hover:text-white flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
              title="Generate Shareable Snapshot Card"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCopyLink(leadArticle.id, leadArticle.link)}
              className="w-8 h-8 rounded-full bg-black/75 hover:bg-black text-gray-200 hover:text-white flex items-center justify-center transition-all opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
              title="Copy Story Link"
            >
              {copiedId === leadArticle.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Bottom Image Source Pill */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-mono text-white/95 pointer-events-none">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm">{leadOutlet.flag}</span>
              <span className="font-black tracking-wider uppercase truncate">{leadOutlet.name}</span>
              {leadBrokeFirst?.isCurrentArticle && (
                <span className="px-1.5 py-[1px] rounded bg-amber-500 text-black text-[9px] font-black shrink-0">
                  ⚡ BROKE 1ST
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/65 text-[10px] shrink-0">
              {leadIsNew && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
              <Clock className="w-3 h-3 opacity-75" />
              <span>{formatTimeAgo(leadArticle.date)}</span>
            </span>
          </div>
        </div>

        {/* Hero Editorial Body */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
          <div>
            <h1 className="font-sans font-extrabold text-xl sm:text-2xl lg:text-[26px] leading-tight text-[var(--ink)] tracking-tight mb-2.5">
              <button
                type="button"
                onClick={() => onOpenArticle(leadArticle)}
                className="text-left hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                {leadArticle.title}
              </button>
            </h1>

            <p className="text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed line-clamp-3 mb-3">
              {leadArticle.snippet || `Verified lead intelligence report from ${leadOutlet.name}. Open the Terminal Reader for full coverage and multi-wire verification.`}
            </p>

            {/* Live Asset Chips */}
            {leadAssets.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap mb-1">
                {leadAssets.slice(0, 3).map(asset => {
                  const isUp = (asset.change24h ?? 0) >= 0;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => onSetQuery(prev => prev.toLowerCase() === asset.symbol.toLowerCase() ? '' : asset.symbol)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono font-bold border transition-colors cursor-pointer ${
                        searchQuery.toLowerCase() === asset.symbol.toLowerCase()
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                          : isDark
                            ? 'bg-white/5 hover:bg-white/10 border-white/10 text-white'
                            : 'bg-black/5 hover:bg-black/10 border-black/10 text-slate-800'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: asset.color }} />
                      <span>${asset.symbol}</span>
                      {asset.formatted && <span className="opacity-80 font-normal">{asset.formatted}</span>}
                      {typeof asset.change24h === 'number' && (
                        <span className={`text-[9.5px] font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isUp ? '▲' : '▼'}{Math.abs(asset.change24h).toFixed(1)}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Multi-Wire Verification + Clean CTA Row */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            {leadRelated.length > 0 && leadVelocity && (
              <div className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 flex-wrap ${
                isDark ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50 border-emerald-300'
              }`}>
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-[10.5px] font-mono font-black text-emerald-500 uppercase tracking-wider">
                    +{leadRelated.length} CORROBORATING WIRES
                  </span>
                  <span className="text-[10px] font-mono text-[var(--ink-muted)] truncate hidden sm:inline">
                    ({leadRelated.slice(0, 3).map(r => getOutletBadge(r.src).name).join(' · ')})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenPerspective(leadArticle, leadRelated, 'timeline')}
                    className="px-2 py-1 rounded-md text-[10px] font-mono font-bold bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 text-[var(--ink)] flex items-center gap-1 cursor-pointer"
                  >
                    <GitCommitHorizontal className="w-3 h-3 text-emerald-400" />
                    <span>TIMELINE</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPerspective(leadArticle, leadRelated, 'compare')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold text-white flex items-center gap-1 cursor-pointer ${
                      leadMode === 'world' ? 'bg-blue-600 hover:bg-blue-500' : 'bg-red-600 hover:bg-red-500'
                    }`}
                  >
                    <span>COMPARE ⇄</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenArticle(leadArticle)}
                className="rbtn flex-1 py-2.5 text-xs cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>READ LEAD STORY</span>
              </button>
              <a
                href={leadArticle.link}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2.5 rounded-lg border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--accent)]/50 text-[11px] font-mono font-bold inline-flex items-center gap-1.5 transition-colors shrink-0"
                title={`Open original on ${leadOutlet.name}`}
              >
                <span className="hidden sm:inline">SOURCE</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </article>

      {/* RIGHT (40%): Tight, Scannable "Developing Wire" Column (Next 5 Top Stories) */}
      <aside className={`lg:col-span-5 rounded-2xl border flex flex-col overflow-hidden ${
        isDark
          ? 'bg-[var(--surface-solid)] border-[var(--border)] shadow-xl'
          : 'bg-white border-slate-200 shadow-md'
      }`}>
        <div className={`px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 ${
          isDark ? 'bg-white/[0.02]' : 'bg-slate-50/90'
        }`}>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-pulse ${mode === 'world' ? 'bg-blue-500' : 'bg-red-500'}`} />
            <h2 className="font-display text-base sm:text-lg tracking-wider text-[var(--ink)] leading-none">
              DEVELOPING WIRE
            </h2>
          </div>
          <span className="text-[10px] font-mono font-bold text-[var(--ink-muted)] uppercase tracking-wider">
            TOP {developingArticles.length} NEXT
          </span>
        </div>

        <div className="flex-1 divide-y divide-[var(--border)] flex flex-col justify-between">
          {developingArticles.map((art, i) => {
            const globalIdx = i + 1;
            const outlet = getOutletBadge(art.src);
            const rel = clusterMap.get(art.id) || EMPTY_RELATED;
            const brokeFirst = getBrokeFirstInfo(art, rel);
            const isSaved = savedIds.has(art.id);
            const isRead = readIds.has(art.id) && (dashboardSettings.dimReadArticles ?? true);
            const isNew = art.date.getTime() > lastVisitTime;
            const isFocused = focusedIdx === globalIdx;
            const assets = dashboardSettings.showAssetTags
              ? detectAssetsInArticle(art.title, art.snippet, marketQuotes, art.mode || mode)
              : [];

            return (
              <div
                key={art.id || globalIdx}
                data-article-idx={globalIdx}
                onClick={() => onOpenArticle(art)}
                className={`group/wire px-4 py-3 flex-1 flex flex-col justify-center gap-1.5 cursor-pointer transition-colors ${
                  isFocused
                    ? 'bg-[var(--accent)]/12 ring-1 ring-inset ring-[var(--accent)]'
                    : isDark
                      ? 'hover:bg-white/[0.035]'
                      : 'hover:bg-slate-50'
                } ${isRead && !isFocused ? 'opacity-65 hover:opacity-100' : ''}`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-[var(--ink-muted)]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-[9.5px] font-black px-1.5 py-[1px] rounded shrink-0 ${
                      mode === 'world'
                        ? 'bg-blue-500/15 text-blue-500 dark:text-blue-400'
                        : 'bg-red-500/15 text-red-500 dark:text-red-400'
                    }`}>
                      0{globalIdx + 1}
                    </span>
                    <span className="shrink-0">{outlet.flag}</span>
                    <span className="font-bold text-[var(--ink)]/90 truncate uppercase">{outlet.name}</span>
                    <span className="opacity-45">•</span>
                    <span className="shrink-0 inline-flex items-center gap-1">
                      {isNew && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                      {formatTimeAgo(art.date)}
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {rel.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenPerspective(art, rel, 'compare')}
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border border-emerald-500/35 hover:bg-emerald-500 hover:text-black transition-colors cursor-pointer"
                        title={`Compare ${rel.length + 1} outlets covering this story`}
                      >
                        {rel.length + 1} WIRES
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleSave(art)}
                      className={`p-1 rounded transition-opacity cursor-pointer ${
                        isSaved
                          ? 'text-amber-400 opacity-100'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)] opacity-70 sm:opacity-0 sm:group-hover/wire:opacity-100'
                      }`}
                      title={isSaved ? 'Remove from Saved' : 'Save Story'}
                    >
                      <Bookmark className={`w-3 h-3 ${isSaved ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>

                <h3 className="font-sans font-bold text-xs sm:text-[13.5px] leading-snug text-[var(--ink)] group-hover/wire:text-[var(--accent)] transition-colors line-clamp-2">
                  {art.title}
                </h3>

                {(assets.length > 0 || brokeFirst?.isCurrentArticle) && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {brokeFirst?.isCurrentArticle && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-black text-amber-500 dark:text-amber-400">
                        <Zap className="w-2.5 h-2.5 fill-current" />
                        <span>BROKE 1ST</span>
                      </span>
                    )}
                    {assets.slice(0, 2).map(ast => {
                      const isUp = (ast.change24h ?? 0) >= 0;
                      return (
                        <button
                          key={ast.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSetQuery(prev => prev.toLowerCase() === ast.symbol.toLowerCase() ? '' : ast.symbol);
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded text-[9.5px] font-mono font-bold border border-[var(--border)] bg-black/5 dark:bg-white/[0.04] hover:border-[var(--accent)]/50 text-[var(--ink)] cursor-pointer"
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: ast.color }} />
                          <span>${ast.symbol}</span>
                          {typeof ast.change24h === 'number' && (
                            <span className={isUp ? 'text-emerald-400' : 'text-rose-400'}>
                              {isUp ? '▲' : '▼'}{Math.abs(ast.change24h).toFixed(1)}%
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>
    </section>
  );
});
