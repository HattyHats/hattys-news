import { memo, useMemo, useState, useId } from 'react';
import {
  Camera, Check, ExternalLink, EyeOff, GitCommitHorizontal, Pin,
  Share2, Zap,
} from 'lucide-react';
import { Article, AppMode, DashboardSettings } from '../../types';
import { CardImage } from './CardImage';
import { StoryCardActions, StoryVoteButtons, openStoryFromCard, stopFeedEnter } from './StoryCardActions';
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
  headlineView?: boolean;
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
  isSaved,
  isRead = false,
  isNew,
  isHero = false,
  headlineView = false,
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
  const titleId = useId();
  const summaryId = useId();
  const inlineTakeaways = useMemo(
    () => (showInlineTldr ? buildArticleTakeaways(article, relatedSources, cardMode, marketQuotes) : []),
    [showInlineTldr, article, relatedSources, cardMode, marketQuotes]
  );

  const shouldDimRead = isRead && (dashboardSettings.dimReadArticles ?? true) && !isFocused;

  const hasPublicationDate = Number.isFinite(article.date.getTime()) && article.date.getTime() > 0;
  const canCompare = relatedSources.length > 0;

  return (
    <article
      data-article-idx={idx}
      aria-labelledby={titleId}
      onKeyDown={stopFeedEnter}
      onClick={event => openStoryFromCard(event, () => onOpenArticle(article))}
      className={`card group story-scan-card ${headlineView ? 'headline-card' : ''} ${
        isHero ? 'lg:col-span-2 sm:col-span-2' : 'col-span-1'
      } ${isFocused ? 'ring-2 ring-[var(--accent)] border-[var(--accent)]' : shouldDimRead ? 'opacity-70 hover:opacity-100 focus-within:opacity-100' : ''}`}
    >
      <div className="story-scan-body story-scan-with-photo">
        <div className="story-scan-copy">
          <h2 className="ct" id={titleId}>
            <button type="button" className="story-headline-read" onClick={() => onOpenArticle(article)}>
              <span className="story-card-title" title={article.title}>{article.title}</span>
            </button>
          </h2>
          <div className="story-card-meta">
            <span className="story-card-publisher">{outlet.name}</span>
            <time dateTime={hasPublicationDate ? article.date.toISOString() : undefined}
              title={hasPublicationDate ? article.date.toLocaleString() : 'Publication time unavailable'}>
              {formatTimeAgo(article.date)}
            </time>
            {isRead && <span className={shouldDimRead ? 'story-card-was-read' : ''}>Already read</span>}
            {!isRead && isNew && <span className="story-card-new">New</span>}
          </div>
          {!headlineView && article.snippet && <p className="story-scan-snippet">{article.snippet}</p>}
        </div>
        <div className="story-scan-photo" aria-hidden="true">
          <CardImage article={article} mode={cardMode} priority={idx === 0} />
        </div>
      </div>

      <StoryCardActions saved={isSaved} onSave={() => onToggleSave(article)}
        desktopVotes={<StoryVoteButtons pulse={pulse} placement="desktop" onVote={direction => onVotePulse(article.id, direction)} />}>
        <div className="story-card-secondary" aria-label="Story shortcuts">
          {canCompare && (
            <>
              <button type="button" onClick={() => onOpenPerspective(article, relatedSources, 'compare')}>Compare coverage</button>
              <button type="button" onClick={() => onOpenPerspective(article, relatedSources, 'timeline')}>
                <GitCommitHorizontal aria-hidden="true" size={14} /> Timeline
              </button>
            </>
          )}
          <button type="button" onClick={() => setShowInlineTldr(value => !value)}
            aria-expanded={showInlineTldr} aria-controls={summaryId}>
            <Zap aria-hidden="true" size={13} /> Quick summary
          </button>
          <a href={article.link} target="_blank" rel="noopener noreferrer" title={`Open original article on ${outlet.name}`}>
            <ExternalLink aria-hidden="true" size={14} /> Original story
          </a>
          <button type="button" onClick={() => onCopyLink(article.id, article.link)}>
            {copiedId === article.id ? <Check aria-hidden="true" size={14} /> : <Share2 aria-hidden="true" size={14} />}
            {copiedId === article.id ? 'Link copied' : 'Copy link'}
          </button>
        </div>
        <div id={summaryId} hidden={!showInlineTldr} className="story-card-summary">
          {inlineTakeaways.length ? <ul>{inlineTakeaways.map((item, index) => <li key={index}>{item}</li>)}</ul> :
            <p>No quick summary is available for this story.</p>}
        </div>
        <StoryVoteButtons pulse={pulse} placement="mobile" onVote={direction => onVotePulse(article.id, direction)} />
        <details className="story-card-extra">
          <summary>Story tools</summary>
          <div className="story-card-detail">
          <span>{categoryConfig.label}</span>
          {storyImpact && <span>{storyImpact.label}</span>}
          {blindspot && <span>Blindspot</span>}
          {isPinnedSource && <span>Pinned source</span>}
          {brokeFirst?.isCurrentArticle && <span>First in this group</span>}
          {coverageVelocity && coverageVelocity.outletCount > 1 && (
            <span>{relatedSources.length + 1} linked reports · {coverageVelocity.regionCount} regions</span>
          )}
          </div>
          <div className="story-card-secondary" aria-label="Publisher and sharing tools">
          <button type="button" onClick={() => onOpenSnapshot(article)}>
            <Camera aria-hidden="true" size={14} /> Share card
          </button>
          {onTogglePinSource && (
            <button type="button" onClick={() => onTogglePinSource(article.src)}>
              <Pin aria-hidden="true" size={14} /> {isPinnedSource ? 'Unpin source' : 'Pin source'}
            </button>
          )}
          {onMuteSource && (
            <button type="button" onClick={() => onMuteSource(article.src)}>
              <EyeOff aria-hidden="true" size={14} /> Mute source
            </button>
          )}
          </div>
        {detectedAssets.length > 0 && (
          <div className="story-card-secondary" role="group" aria-label="Related market topics">
            {detectedAssets.slice(0, 2).map(asset => {
              const active = searchQuery.toLowerCase() === asset.symbol.toLowerCase();
              return <button type="button" key={asset.id} aria-pressed={active}
                onClick={() => onSetQuery(prev => prev.toLowerCase() === asset.symbol.toLowerCase() ? '' : asset.symbol)}>
                ${asset.symbol}{asset.formatted ? ` · ${asset.formatted}` : ''}
                {typeof asset.change24h === 'number' && (
                  <span className={asset.change24h >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    {asset.change24h >= 0 ? '+' : '−'}{Math.abs(asset.change24h).toFixed(1)}%
                  </span>
                )}
              </button>;
            })}
          </div>
        )}
        </details>
      </StoryCardActions>
    </article>
  );
});
