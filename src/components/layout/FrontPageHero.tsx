import {
  Flame,
  Bookmark,
  Check,
  BookOpen,
  ExternalLink,
  Share2,
  Radio,
  GitCommitHorizontal,
  Play,
  Pause,
} from 'lucide-react';
import { Article, AppMode, DashboardSettings } from '../../types';
import { CardImage } from '../cards/CardImage';
import { detectAssetsInArticle, getOutletBadge } from '../../utils/classifier';
import { formatTimeAgo } from '../../utils/formatters';
import { CRYPTO_CATEGORIES, WORLD_CATEGORIES } from '../../config/feeds';
import { TerminalAudioPlayer } from '../../hooks/useTerminalAudioPlayer';
import { buildBriefTracks, getBriefQueueLabel } from '../../utils/brief';

export const FRONT_PAGE_STORY_COUNT = 13;
export const FRONT_PAGE_MIN_STORY_COUNT = 5;
export const FRONT_PAGE_LATEST_OFFSET = 1;
export const FRONT_PAGE_MORE_OFFSET = 7;
export const FRONT_PAGE_BAND_OFFSET = 10;

interface FrontPageHeroProps {
  order:string[];
  readerPoll: React.ReactNode;
  leadArticle: Article;
  latestArticles: Article[];
  moreArticles: Article[];
  bandArticles: Article[];
  briefStories: Article[];
  showBrief: boolean;
  showFullBrief: boolean;
  onToggleFullBrief: () => void;
  mode: AppMode;
  isDesktop: boolean;
  savedIds: Set<string>;
  readIds: Set<string>;
  lastVisitTime: number;
  copiedId: string | null;
  focusedIdx: number | null;
  dashboardSettings: DashboardSettings;
  marketQuotes: Record<string, { price: number; change24h: number; formatted: string }>;
  clusterMap: Map<string, Article[]>;
  searchQuery: string;
  audioPlayer: TerminalAudioPlayer;
  onOpenArticle: (article: Article) => void;
  onToggleSave: (article: Article) => void;
  onCopyLink: (id: string, link: string) => void;
  onOpenPerspective: (article: Article, related: Article[], initialTab?: 'compare' | 'timeline') => void;
  onSetQuery: (q: string | ((prev: string) => string)) => void;
}

const MARKET_ROWS = [
  { key: 'BTC', short: 'BTC', label: 'BITCOIN' },
  { key: 'ETH', short: 'ETH', label: 'ETHEREUM' },
  { key: 'SPY', short: 'SPY', label: 'S&P 500' },
  { key: 'GOLD', short: 'XAU', label: 'GOLD SPOT' },
];

function isLiveQuote(quote?: { price: number; formatted: string }) {
  return Boolean(quote && quote.price > 0 && quote.formatted && quote.formatted !== '—');
}

export function FrontPageHero({
  order,
  readerPoll,
  leadArticle,
  latestArticles,
  moreArticles,
  bandArticles,
  briefStories,
  showBrief,
  showFullBrief,
  onToggleFullBrief,
  mode,
  isDesktop,
  savedIds,
  readIds,
  lastVisitTime,
  copiedId,
  focusedIdx,
  dashboardSettings,
  marketQuotes,
  clusterMap,
  searchQuery,
  audioPlayer,
  onOpenArticle,
  onToggleSave,
  onCopyLink,
  onOpenPerspective,
  onSetQuery,
}: FrontPageHeroProps) {
  const isWorldMode = mode === 'world';
  const leadMode = leadArticle.mode || mode;
  const categories = leadMode === 'world' ? WORLD_CATEGORIES : CRYPTO_CATEGORIES;
  const categoryFor = (article: Article) =>
    categories.find(c => c.id === article.primaryCat) || categories[0];
  const leadCat = categoryFor(leadArticle);
  const leadOutlet = getOutletBadge(leadArticle.src);
  const leadRelated = clusterMap.get(leadArticle.id) || [];
  const leadWireCount = new Set([leadArticle.src,...leadRelated.map(a=>a.src)]).size;
  const hasLeadWires = leadWireCount > 1;
  const leadSaved = savedIds.has(leadArticle.id);
  const leadIsNew = leadArticle.date.getTime() > lastVisitTime;
  const leadGlowClass =
    focusedIdx === 0
      ? isWorldMode
        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] shadow-[0_0_28px_rgba(37,99,235,0.22)]'
        : 'border-[var(--accent)] ring-2 ring-[var(--accent)] shadow-[0_0_28px_rgba(239,68,68,0.22)]'
      : isWorldMode
        ? 'border-[var(--accent)]/30 shadow-[0_26px_60px_-42px_rgba(37,99,235,0.65)]'
        : 'border-[var(--accent)]/30 shadow-[0_26px_60px_-42px_rgba(220,38,38,0.65)]';

  const leadAssets = dashboardSettings.showAssetTags
    ? detectAssetsInArticle(leadArticle.title, leadArticle.snippet, marketQuotes, leadMode)
    : [];

  const newCount = latestArticles.filter(a => a.date.getTime() > lastVisitTime).length;
  const liveQuoteCount = MARKET_ROWS.filter(row => isLiveQuote(marketQuotes[row.key])).length;

  const editionLabel = isWorldMode ? 'GLOBAL' : 'CRYPTO';
  const briefQueueLabel = getBriefQueueLabel(mode);
  const briefIsPlaying = audioPlayer.isActive && audioPlayer.sourceLabel === briefQueueLabel;
  const briefTracks = buildBriefTracks(briefStories, mode);

  const toggleBriefPlayback = () => {
    if (briefIsPlaying) {
      audioPlayer.togglePlayPause();
      return;
    }
    if (briefTracks.length > 0) {
      audioPlayer.playQueue(briefTracks, 0, briefQueueLabel);
    }
  };

  return (
    <section aria-label="Front page lead story and latest wire" className="edition-front mb-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_356px] lg:items-start">
        {/* Lead story (row 1, left) */}
        <article
          data-article-idx={0}
          className={`relative overflow-hidden rounded-2xl border bg-[var(--surface)] transition-shadow lg:col-start-1 lg:row-start-1 ${leadGlowClass}`}
        >
          <div className="edition-photo relative h-[228px] overflow-hidden bg-[#0c0c10] sm:h-[300px] lg:h-[360px]">
            <CardImage key={leadArticle.id} article={leadArticle} mode={leadMode} priority={true} />

            <button
              type="button"
              onClick={() => onOpenArticle(leadArticle)}
              aria-label={`Read lead story: ${leadArticle.title}`}
              className="absolute inset-0 z-[1] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
            />

            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5">
              <span className="inline-flex h-6 items-center gap-1.5 rounded bg-[var(--accent)] px-2 font-mono text-[8.5px] font-bold uppercase tracking-[0.1em] text-white shadow-lg">
                <Flame className="h-3 w-3 fill-current" />
                LEAD STORY
              </span>
            </div>

            <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleSave(leadArticle)}
                aria-pressed={leadSaved}
                aria-label={leadSaved ? 'Remove lead story from saved' : 'Save lead story'}
                title={leadSaved ? 'Remove from Saved' : 'Save lead story'}
                className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm transition-colors cursor-pointer ${
                  leadSaved
                    ? 'bg-amber-500 text-black shadow-lg'
                    : 'bg-black/65 text-gray-200 hover:bg-black hover:text-white'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${leadSaved ? 'fill-black' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onCopyLink(leadArticle.id, leadArticle.link)}
                aria-label={copiedId === leadArticle.id ? 'Lead story link copied' : 'Copy lead story link'}
                title="Copy story link"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-gray-200 backdrop-blur-sm transition-colors hover:bg-black hover:text-white cursor-pointer"
              >
                {copiedId === leadArticle.id ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="lead-copy pointer-events-none absolute inset-x-0 bottom-0 z-[2] px-4 pb-4 sm:px-5 sm:pb-5">
              <div
                className={`mb-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] ${
                  isWorldMode ? 'text-blue-200' : 'text-red-200'
                }`}
              >
                {leadCat.label} · {leadMode === 'world' ? 'GLOBAL DESK' : 'CRYPTO DESK'}
              </div>
              <h1 id="lead-headline" className="lead-title max-w-[900px] text-[23px] font-extrabold leading-[1.08] tracking-[-0.015em] text-white [text-shadow:0_3px_24px_rgba(0,0,0,0.65)] sm:text-[30px] lg:text-[38px]">
                {leadArticle.title}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[8.5px] uppercase tracking-[0.06em] text-white/75 sm:text-[9.5px]">
                <span className="inline-flex items-center gap-1 rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-bold text-white">
                  <span>{leadOutlet.flag}</span>
                  <span>{leadOutlet.name}</span>
                </span>
                <span className="opacity-40">·</span>
                <span>{formatTimeAgo(leadArticle.date)}</span>
                {leadIsNew && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                <span className="opacity-40">·</span>
                <span className="text-emerald-300">
                  {hasLeadWires ? `${leadWireCount} SOURCES` : '1 SOURCE'}
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <p className="mb-3 max-w-[860px] text-[12.5px] leading-relaxed text-[var(--ink-muted)] sm:text-[13.5px]">
              {leadArticle.snippet ||
                `Open the story from ${leadOutlet.name} to read more.`}
            </p>

            {leadAssets.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {leadAssets.slice(0, 3).map(asset => {
                  const isUp = (asset.change24h ?? 0) >= 0;
                  const isActive = searchQuery.toLowerCase() === asset.symbol.toLowerCase();
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        onSetQuery(prev => (prev.toLowerCase() === asset.symbol.toLowerCase() ? '' : asset.symbol))
                      }
                      className={`inline-flex min-h-10 items-center gap-1 rounded-md border px-2 font-mono text-[10.5px] font-bold transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--accent)]/50'
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: asset.color }} />
                      <span>${asset.symbol}</span>
                      {asset.formatted && <span className="font-normal opacity-80">{asset.formatted}</span>}
                      {typeof asset.change24h === 'number' && (
                        <span className={`text-[9.5px] ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isUp ? '▲' : '▼'}
                          {Math.abs(asset.change24h).toFixed(1)}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenArticle(leadArticle)}
                className="rbtn min-h-11 flex-1 cursor-pointer px-4 text-[11px] sm:flex-none"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>READ FULL STORY</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(leadArticle)}
                aria-pressed={leadSaved}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 font-mono text-[10px] font-bold tracking-[0.06em] transition-colors cursor-pointer ${
                  leadSaved
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--ink-muted)] hover:border-[var(--accent)]/50 hover:text-[var(--ink)]'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${leadSaved ? 'fill-amber-400' : ''}`} />
                <span>{leadSaved ? 'SAVED' : 'SAVE'}</span>
              </button>

              <a
                href={leadArticle.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-[10px] font-bold text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)]/50 hover:text-[var(--ink)]"
                title={`Open original story on ${leadOutlet.name}`}
                aria-label={`Open original story on ${leadOutlet.name}`}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">SOURCE</span>
              </a>

              {hasLeadWires && (
                <button
                  type="button"
                  onClick={() => onOpenPerspective(leadArticle, leadRelated, 'compare')}
                  className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 font-mono text-[9px] font-bold tracking-[0.06em] text-emerald-400 transition-colors hover:bg-emerald-500/20 cursor-pointer"
                  title={`Compare coverage across ${leadWireCount} outlets`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>Compare {leadWireCount} sources</span>
                  <GitCommitHorizontal className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {readerPoll}
        </article>

        {/* Right rail: latest, brief, markets (desktop rows 1-3) */}
        <aside className="flex min-w-0 flex-col gap-3.5 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          {order.map(name=>name==="Latest wire" ? (
          <section key={name} aria-label="Latest wire"
            className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-white/[0.02] px-3 py-2.5">
              <h2 className="font-display text-xl leading-none tracking-[0.09em] text-[var(--ink)]">Latest stories</h2>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[8px] font-bold tracking-[0.08em] text-emerald-400">
                {newCount > 0 ? `${newCount} NEW` : 'HEADLINES'}
              </span>
            </div>
            <div>
              {latestArticles.map((article, index) => {
                const outlet = getOutletBadge(article.src);
                const isRead = readIds.has(article.id) && (dashboardSettings.dimReadArticles ?? true);
                const isNew = article.date.getTime() > lastVisitTime && !readIds.has(article.id);
                return (
                  <button
                    key={article.id}
                    type="button"
                    data-article-idx={index + FRONT_PAGE_LATEST_OFFSET}
                    onClick={() => onOpenArticle(article)}
                    className={`group flex min-h-[56px] w-full items-start gap-2.5 border-b border-[var(--border)] px-3 py-3 text-left transition-colors last:border-b-0 hover:bg-[var(--accent)]/[0.055] cursor-pointer ${
                      focusedIdx === index + FRONT_PAGE_LATEST_OFFSET
                        ? 'bg-[var(--accent)]/10 ring-1 ring-inset ring-[var(--accent)]'
                        : ''
                    } ${isRead ? 'opacity-65 hover:opacity-100' : ''}`}
                  >
                    <span className="latest-number" aria-hidden="true">{String(index+1).padStart(2,"0")}</span>
                    <span className="edition-age w-[42px] shrink-0 pt-0.5 font-mono text-[8.5px] leading-tight text-[var(--ink-muted)]">
                      {formatTimeAgo(article.date)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="edition-headline line-clamp-4 block text-[12px] font-semibold leading-snug text-[var(--ink)] transition-colors group-hover:text-[var(--accent)]">
                        {article.title}
                      </span>
                      <span className="edition-source mt-1 block font-mono text-[8px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                        {outlet.flag} {outlet.name}
                      </span>
                    </span>
                    {isNew && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />}
                  </button>
                );
              })}
            </div>
          </section>

          ) : name==="The brief" ? showBrief && (
          <section key={name} aria-label="The brief"
            className={`overflow-hidden rounded-xl border border-[var(--accent)]/25 ${
              isWorldMode
                ? 'bg-[linear-gradient(180deg,rgba(37,99,235,0.06),rgba(37,99,235,0))]'
                : 'bg-[linear-gradient(180deg,rgba(220,38,38,0.06),rgba(220,38,38,0))]'
            }`}
          >
            <div className="flex items-start justify-between gap-2 px-3 pb-0 pt-3">
              <div>
                <h2 className="font-display text-xl leading-none tracking-[0.09em] text-[var(--ink)]">The brief</h2>
                <div className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                  60-SECOND AUDIO · {editionLabel}
                </div>
              </div>
              <span className="rounded border border-amber-500/30 bg-amber-500/[0.08] px-1.5 py-0.5 font-mono text-[7.5px] font-bold tracking-[0.08em] text-amber-400">
                AUDIO
              </span>
            </div>

            <div className="p-3">
              <button
                type="button"
                onClick={toggleBriefPlayback}
                disabled={briefTracks.length === 0}
                aria-pressed={briefIsPlaying}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-md border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-2.5 font-mono text-[9px] font-bold tracking-[0.08em] text-[var(--ink)] transition-colors hover:bg-[var(--accent)]/20 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white">
                  {briefIsPlaying && !audioPlayer.isPaused ? (
                    <Pause className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                </span>
                <span>
                  {briefIsPlaying ? (audioPlayer.isPaused ? 'RESUME BRIEF' : 'PAUSE BRIEF') : 'PLAY BRIEF'}
                </span>
                <span aria-hidden="true" className="ml-auto flex h-3.5 items-end gap-0.5">
                  {[5, 10, 7, 12, 6].map((height, i) => (
                    <i
                      key={i}
                      className={`block w-0.5 rounded-sm bg-[var(--accent-b)] ${
                        briefIsPlaying && !audioPlayer.isPaused ? 'animate-pulse' : 'opacity-70'
                      }`}
                      style={{ height: `${height}px`, animationDelay: `${i * 110}ms` }}
                    />
                  ))}
                </span>
              </button>

              <ul className="mt-2.5 flex list-none flex-col gap-0.5 p-0">
                {briefStories.slice(0, 3).map((article, index) => {
                  const isSpeaking = briefIsPlaying && audioPlayer.activeTrack?.id === article.id;
                  return (
                    <li key={article.id}>
                      <button
                        type="button"
                        onClick={() => onOpenArticle(article)}
                        className={`flex min-h-10 w-full items-start gap-1.5 rounded px-1 py-1 text-left text-[10.5px] leading-relaxed transition-colors cursor-pointer ${
                          isSpeaking
                            ? 'text-emerald-400'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <span className="font-mono text-[11px] leading-none text-[var(--accent-b)]">›</span>
                        <span className="line-clamp-2">
                          {index + 1}. {article.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={onToggleFullBrief}
                aria-expanded={showFullBrief}
                aria-controls={showFullBrief ? 'full-brief' : undefined}
                className="mt-1 flex min-h-10 w-full items-center justify-center gap-1 rounded border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[8px] font-bold tracking-[0.08em] text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)]/50 hover:text-[var(--ink)] cursor-pointer"
              >
                {showFullBrief ? 'HIDE FULL BRIEF' : 'OPEN FULL BRIEF'}
              </button>
            </div>
          </section>
          ) : (
          <section key={name} aria-label="Markets"
            className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] lg:block"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-white/[0.02] px-3 py-2.5">
              <h2 className="font-display text-xl leading-none tracking-[0.09em] text-[var(--ink)]">Markets</h2>
              <span
                className={`font-mono text-[7.5px] font-bold uppercase tracking-[0.08em] ${
                  liveQuoteCount > 0 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {liveQuoteCount > 0 ? `${liveQuoteCount} QUOTES` : 'AWAITING FEED'}
              </span>
            </div>
            <div>
              {MARKET_ROWS.map(row => {
                const quote = marketQuotes[row.key];
                const live = isLiveQuote(quote);
                const hasChange = live && quote && Number.isFinite(quote.change24h);
                const isUp = hasChange && quote ? quote.change24h >= 0 : false;
                return (
                  <div
                    key={row.key}
                    className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2.5 font-mono last:border-b-0"
                  >
                    <span className="w-10 shrink-0 text-[9px] font-bold tracking-[0.04em] text-[var(--ink)]">
                      {row.short}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[7.5px] tracking-[0.04em] text-[var(--ink-muted)]">
                      {row.label}
                    </span>
                    <span className="text-[9.5px] text-[var(--ink)]">{live && quote ? quote.formatted : '—'}</span>
                    <span
                      className={`w-12 text-right text-[8.5px] ${
                        hasChange ? (isUp ? 'text-emerald-400' : 'text-rose-400') : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {hasChange && quote
                        ? `${isUp ? '▲' : '▼'}${Math.abs(quote.change24h).toFixed(2)}%`
                        : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
          ))}
        </aside>

        {/* More top stories (desktop only, row 2) */}
        {isDesktop && moreArticles.length > 0 && (
          <section className="lg:col-start-1 lg:row-start-2">
            <div className="mb-2.5 flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2">
              <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--ink)]">
                <span className="h-px w-3.5 bg-[var(--accent-b)]" />
                MORE TOP STORIES
              </div>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--ink-muted)]">
                NEXT IN LINE
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3.5">
              {moreArticles.slice(0, 3).map((article, index) => {
                const cat = categoryFor(article);
                const outlet = getOutletBadge(article.src);
                const articleIdx = index + FRONT_PAGE_MORE_OFFSET;
                return (
                  <article
                    key={article.id}
                    data-article-idx={articleIdx}
                    className={`flex flex-col overflow-hidden rounded-xl border bg-[var(--surface)] transition-colors ${
                      focusedIdx === articleIdx
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
                        : 'border-[var(--border)] hover:border-[var(--accent)]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenArticle(article)}
                      aria-label={`Read story: ${article.title}`}
                      className="relative block h-[118px] w-full cursor-pointer overflow-hidden"
                    >
                      <CardImage article={article} mode={article.mode || mode} />
                      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
                    </button>
                    <div className="flex flex-1 flex-col gap-1.5 p-3">
                      <span className="font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[var(--accent-b)]">
                        {cat.label}
                      </span>
                      <h3 className="min-h-[2.6rem] text-[13.5px] font-bold leading-snug text-[var(--ink)]">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(article)}
                          className="line-clamp-2 min-h-10 text-left transition-colors hover:text-[var(--accent)] cursor-pointer"
                        >
                          {article.title}
                        </button>
                      </h3>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-1 font-mono text-[8.5px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                        <span className="truncate">{outlet.name}</span>
                        <span className="shrink-0">{formatTimeAgo(article.date)}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Section band (row 3 desktop, after the rail on phone) */}
        {bandArticles.length > 0 && (
          <section className="lg:col-start-1 lg:row-start-3">
            <div className="mb-2.5 flex items-end justify-between gap-3 border-b border-[var(--border)] pb-1.5">
              <h2 className="font-display text-[25px] leading-none tracking-[0.08em] text-[var(--ink)]">
                MORE COVERAGE
              </h2>
              <span className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                {editionLabel} DESK
              </span>
            </div>
            <div className="no-scrollbar flex snap-x gap-2.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-3 lg:overflow-visible">
              {bandArticles.slice(0, 3).map((article, index) => {
                const cat = categoryFor(article);
                const outlet = getOutletBadge(article.src);
                const articleIdx = index + FRONT_PAGE_BAND_OFFSET;
                return (
                  <button
                    key={article.id}
                    type="button"
                    data-article-idx={articleIdx}
                    onClick={() => onOpenArticle(article)}
                    className={`flex w-[218px] shrink-0 snap-start flex-col overflow-hidden rounded-lg border bg-[var(--surface)] text-left transition-colors sm:w-[248px] lg:w-auto lg:flex-row lg:items-center lg:gap-2.5 lg:p-2.5 ${
                      focusedIdx === articleIdx
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
                        : 'border-[var(--border)] hover:border-[var(--accent)]/45 hover:bg-[var(--surface-solid)]'
                    }`}
                  >
                    <span className="relative block h-[92px] w-full shrink-0 overflow-hidden lg:h-[66px] lg:w-[82px] lg:rounded-md">
                      <CardImage article={article} mode={article.mode || mode} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 p-2.5 lg:gap-0.5 lg:p-0">
                      <span className="font-mono text-[8px] font-bold uppercase tracking-[0.1em] text-[var(--accent-b)]">
                        {cat.label}
                      </span>
                      <span className="line-clamp-2 text-[11.5px] font-bold leading-snug text-[var(--ink)]">
                        {article.title}
                      </span>
                      <span className="font-mono text-[7.5px] uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                        {outlet.name} · {formatTimeAgo(article.date)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
