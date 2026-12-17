import {updatePageMeta} from './utils/pageMeta';
import {usePriceAlerts,AlertBanner} from './components/layout/PriceAlerts';
import {mergeArchive,readArchive,storeArchive} from './utils/editions';
import { ReaderPoll } from './components/layout/ReaderPoll';
import './press.css';
import {sentimentHistory} from './utils/frontDesk';
import {ReaderGoals,SavedStoriesShortcut,useGoals} from './components/layout/ReaderGoals';
import {isTech} from './utils/readerGoals';
import {coins as profileCoins} from './utils/marketStream'
import {catalog} from './utils/lessons'
import {hubPath,readHub} from './utils/editionHub'
import './editionHub.css'
import './launch.css'
import {SiteInfo} from './components/layout/SiteInfo'
import { DailyDesk } from './components/layout/DailyDesk';
import { SavedStoryActions, SavedStoryToolbar, useSavedStoryOrganization, type SavedScope } from './components/layout/SavedStoryOrganizer';
import { StoryWatch, useStoryWatch } from './components/layout/StoryWatch';
import {canNotify} from './utils/editionPrefs';
import {AlertSchedule,RailOrder,useEditionSettings} from './components/layout/EditionSettings';
import './personal.css';
import './headlines.css';
import { retainPreviousCoverage, lastFeedTime, scheduleNewsRefresh, storyKey, alertCandidate, publisherLink, shareStory } from './utils/feedHealth';
import { summarizeSources, verifiedFeedTime, type SourceHealthEntry, type SourceResult } from './utils/sourceHealth';
import SourceHealth from './components/common/SourceHealth';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BellRing,
  ShieldAlert,
  Flame,
  CheckCircle2,
  Keyboard,
  Star,
  Plus,
  X,
  Crosshair,
  Target,
  Play,
  Eye,
  EyeOff,
  Pin,
  Bookmark,
  History,
  Trash2,
  Zap,
} from 'lucide-react';

import { AppMode, Article, FearGreedData, FeedConfig, ViewLayoutMode, WorldRegionId } from './types';
import { CRYPTO_FEEDS, WORLD_FEEDS, CRYPTO_CATEGORIES, WORLD_CATEGORIES, WORLD_REGIONS, DEFAULT_DASHBOARD_SETTINGS } from './config/feeds';
import { ASSET_DEFINITIONS } from './config/assets';
import { getEditorialPhoto } from './config/photos';
import { cleanWireTitle, cleanWireSnippet, getPublisherRoot, safeParseDate, extractReadableBody } from './utils/textCleaner';
import { classifyArticle, detectArticleRegions, isGlobalBlindspot, isCryptoRelevantArticle } from './utils/classifier';
import { computeArticleClusters, deduplicateClusteredArticles, interleaveArticlesByDiversity, extractTrendingTopics } from './utils/clustering';
import { fetchUsgsEarthquakeWire, fetchHackerNewsFlashWire } from './utils/flashWires';
import { loadCachedArticlesForMode, saveArticlesCache } from './utils/storage';
import { getUpcomingCatalysts } from './utils/formatters';
import {
  loadAndSyncDailyStreak,
  markDailyStreakCaughtUp,
  loadLastCaughtUpTimestamp,
  saveCaughtUpTimestamp,
  DailyStreakState,
} from './utils/dailyHabit';
import {
  computeStoryPulse,
  loadUserPulseVotes,
  saveUserPulseVote,
  PulseVote,
} from './utils/communityPulse';
import {
  fetchDailyCallCrowd,
  postDailyCallCrowd,
  fetchPulseBatch,
  postPulseVote,
  DailyCallCrowdData,
  LiveVoteTally,
} from './utils/communityApi';
import {
  CRYPTO_RADAR_SUGGESTIONS,
  WORLD_RADAR_SUGGESTIONS,
  loadRadarTerms,
  saveRadarTerms,
  matchesAnyRadarTerm,
  matchesSingleRadarTerm,
} from './utils/radar';
import {
  loadDailyCalls,
  resolveDueDailyCalls,
  submitDailyCall,
  computeDailyCallStats,
  getLocalDateStr,
  DailyCallRecord,
} from './utils/dailyCall';
import { analyzeSignalQuality } from './utils/signalFilter';
import { AudioTrack, useTerminalAudioPlayer } from './hooks/useTerminalAudioPlayer';

const EMPTY_RELATED: Article[] = [];

function pickFeedThumbnail(item: any): string {
  if (item.enclosure?.url && typeof item.enclosure.url === 'string') {
    return item.enclosure.url;
  }
  const media = item['media:content'];
  if (Array.isArray(media) && media.length > 0) {
    // Prefer a crisp medium variant (420px-960px wide) when feeds like The Guardian supply multiple sizes
    let bestUrl = '';
    let bestScore = -1;
    for (const entry of media) {
      const url = entry?.$?.url || entry?.url;
      if (!url) continue;
      const w = parseInt(String(entry?.$?.width || ''), 10);
      if (!isNaN(w) && w > 0) {
        const score = w >= 420 && w <= 960 ? 1000 - Math.abs(680 - w) : w > 960 ? 400 - Math.min(399, (w - 960) / 10) : w;
        if (score > bestScore) {
          bestScore = score;
          bestUrl = url;
        }
      } else if (!bestUrl) {
        bestUrl = url;
      }
    }
    if (bestUrl) return bestUrl;
  } else if (media) {
    const singleUrl = media?.$?.url || media?.url;
    if (singleUrl) return singleUrl;
  }
  if (item['media:thumbnail']) {
    const thumb = item['media:thumbnail']?.$?.url || item['media:thumbnail']?.url;
    if (thumb) return thumb;
  }
  const content = item.contentEncoded || item.content || item.description || '';
  const match = content.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match && match[1]) {
    const candidate = match[1].trim();
    if (!candidate.includes('feedburner') && !candidate.includes('pixel') && !candidate.includes('spacer') && !candidate.endsWith('.gif')) {
      return candidate;
    }
  }
  return '';
}

// Modular Components (Core above-the-fold eagerly loaded; heavy drawers/modals/views code-split on demand)
import { Header } from './components/layout/Header';
const MorningBrief = lazy(() => import('./components/layout/MorningBrief').then(m=>({default:m.MorningBrief})));
import { FilterTabs } from './components/layout/FilterTabs';
import { MobileTabBar } from './components/layout/MobileTabBar';
import {
  FrontPageHero,
  FRONT_PAGE_STORY_COUNT,
  FRONT_PAGE_MIN_STORY_COUNT,
  FRONT_PAGE_LATEST_OFFSET,
  FRONT_PAGE_MORE_OFFSET,
  FRONT_PAGE_BAND_OFFSET,
} from './components/layout/FrontPageHero';
import { ArticleCard } from './components/cards/ArticleCard';
import { StoryVoteButtons } from './components/cards/StoryCardActions';
import { SponsoredCard } from './components/cards/SponsoredCard';
import { AffizyAdUnit } from './components/ads/AffizyAdUnit';
import { BackToTop } from './components/common/BackToTop';
import { AudioMiniPlayer } from './components/common/AudioMiniPlayer';
import { CatalystCountdownPill } from './components/common/CatalystCountdownPill';
import { LiveTicker } from './components/tickers/LiveTicker';
import { StockTickerTape } from './components/tickers/StockTickerTape';
import { CommoditiesTicker } from './components/tickers/CommoditiesTicker';

const TerminalWireView = lazy(() =>
  import('./components/views/TerminalWireView').then(m => ({ default: m.TerminalWireView }))
);
const DoomsdayModal = lazy(() =>
  import('./components/modals/DoomsdayModal').then(m => ({ default: m.DoomsdayModal }))
);
const CatalystCalendarModal = lazy(() =>
  import('./components/modals/CatalystCalendarModal').then(m => ({ default: m.CatalystCalendarModal }))
);
const EditionHub=lazy(()=>import('./components/layout/EditionHub'))
const Portfolio = lazy(()=>import('./components/layout/Portfolio'));
const NotificationModal = lazy(() =>
  import('./components/modals/NotificationModal').then(m => ({ default: m.NotificationModal }))
);
const DashboardSettingsModal = lazy(() =>
  import('./components/modals/DashboardSettingsModal').then(m => ({ default: m.DashboardSettingsModal }))
);
const FearGreedModal = lazy(() =>
  import('./components/modals/FearGreedModal').then(m => ({ default: m.FearGreedModal }))
);
const PwaInstallModal = lazy(() =>
  import('./components/modals/PwaInstallModal').then(m => ({ default: m.PwaInstallModal }))
);
const PerspectiveModal = lazy(() =>
  import('./components/modals/PerspectiveModal').then(m => ({ default: m.PerspectiveModal }))
);
const ArticleReaderDrawer = lazy(() =>
  import('./components/modals/ArticleReaderDrawer').then(m => ({ default: m.ArticleReaderDrawer }))
);
const ShareSnapshotModal = lazy(() =>
  import('./components/modals/ShareSnapshotModal').then(m => ({ default: m.ShareSnapshotModal }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('./components/modals/KeyboardShortcutsModal').then(m => ({ default: m.KeyboardShortcutsModal }))
);

export default function App() {
  const matchSponsoredCard = useCallback((grid: HTMLDivElement | null) => {
    if (!grid || typeof ResizeObserver === 'undefined') return;
    let sponsored: Element | null = null;
    const syncSize = () => {
      const height = sponsored?.getBoundingClientRect().height;
      if (height && Number.isFinite(height)) {
        grid.style.setProperty('--news-feed-slot-height', `${height.toFixed(2)}px`);
      } else {
        grid.style.removeProperty('--news-feed-slot-height');
      }
    };
    const resize = new ResizeObserver(syncSize);
    const observeSponsored = () => {
      // SponsoredCard is the grid's only direct card-shaped div. Story cards
      // are articles (and the Saved wrappers use a different class).
      const next = grid.querySelector(':scope > div.card');
      if (next === sponsored) return;
      resize.disconnect();
      sponsored = next;
      if (sponsored) resize.observe(sponsored);
      syncSize();
    };
    observeSponsored();
    const changes = new MutationObserver(observeSponsored);
    changes.observe(grid, { childList: true });
    return () => { changes.disconnect(); resize.disconnect(); };
  }, []);

  const initialUrlParams = useMemo(() => {
    if (typeof window === 'undefined') return { mode: 'crypto' as AppMode, story: '', q: '', topic: '' };
    const sp = new URLSearchParams(window.location.search);
    let preferred = '';
    try { preferred = localStorage.getItem('hattys_mode') || ''; } catch {}
    const m = (sp.get('mode') || preferred) === 'world' ? ('world' as AppMode) : ('crypto' as AppMode);
    return {
      mode: m,
      story: sp.get('story') || '',
      q: sp.get('q') || '',
      topic: sp.get('topic') || '',
    };
  }, []);

  const {credit,goals,temporary}=useGoals();
  const [tech,setTech]=useState(()=>initialUrlParams.mode==='world'&&new URLSearchParams(window.location.search).get('edition')==='tech');
  const [hub,setHub]=useState(()=>readHub(window.location.search,Object.keys(profileCoins),catalog.map(l=>l[0]),initialUrlParams.mode==='crypto'))
  function navigateHub(next:string){
    const base=new URL(window.location.href)
    base.searchParams.set('mode',mode)
    window.history.replaceState({},'',hubPath(base.href,next))
    if(next){setQuery('');setActiveRegion('all');setFilter('all');setPortfolio(false)}
    setHub(next)
    requestAnimationFrame(()=>document.getElementById('hub-start')?.scrollIntoView({block:'start'}))
  }
  const [mode, setMode] = useState<AppMode>(initialUrlParams.mode);
  const initialCached = useMemo(() => loadCachedArticlesForMode(initialUrlParams.mode), [initialUrlParams.mode]);
  const [articles, setArticles] = useState<Article[]>(initialCached);
  const articlesRef = useRef(articles);
  articlesRef.current = articles;
  const [filter, setFilter] = useState(initialUrlParams.topic || 'all');
  const [activeRegion, setActiveRegion] = useState<WorldRegionId>('all');
  const [catchUpDismissed, setCatchUpDismissed] = useState(false);
  const [missingStory, setMissingStory] = useState<string | null>(null);
  const pendingDeepLinkRef = useRef<{ story: string; q: string } | null>(
    initialUrlParams.story || initialUrlParams.q
      ? { story: initialUrlParams.story, q: initialUrlParams.q }
      : null
  );
  const [rotationSeed, setRotationSeed] = useState<number>(0);
  const rotationSeedRef = useRef<number>(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState<boolean>(initialCached.length === 0);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hattys_theme') !== 'light';
    } catch {
      return true;
    }
  });
  const refreshToastTimerRef = useRef<number | null>(null);
  const notifToastTimerRef = useRef<number | null>(null);

  const [viewMode, setViewMode] = useState<ViewLayoutMode>(() => {
    try {
      const saved = localStorage.getItem('hattys_layout_v2');
      if (saved === 'front' || saved === 'grid' || saved === 'wire') return saved;
      if (localStorage.getItem('hattys_view_mode') === 'wire') return 'wire';
    } catch {}
    return 'front';
  });
  const [headlineMode, setHeadlineMode] = useState(() => {
    try { return localStorage.getItem('hattys_headline_mode_v1') === '1'; } catch { return false; }
  });
  const headlineAvailable = !hub && !['saved', 'history', 'radar'].includes(filter);
  const showHeadlineView = headlineMode && headlineAvailable;
  const chooseHeadlineMode = (enabled: boolean) => {
    setHeadlineMode(enabled);
    setFocusedIdx(null);
    try { localStorage.setItem('hattys_headline_mode_v1', enabled ? '1' : '0'); } catch {}
  };
  const [showMarkets, setShowMarkets] = useState(() => {
    try { return localStorage.getItem('hattys_hide_ticker') !== '1'; } catch { return true; }
  });
  const alerts=usePriceAlerts();
  const settings=useEditionSettings(mode);
  const [portfolio,setPortfolio]=useState(false);
  const [showTools,setShowTools] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  useEffect(() => {
    if (filter !== 'all' || activeRegion !== 'all') setShowTools(true);
    if(query||filter!=='all'||activeRegion!=='all'){
      setHub('')
      if(!pendingDeepLinkRef.current&&/[?&](desk|coin|lesson)=/.test(location.search))
        window.history.replaceState({},'',hubPath(location.href,''))
    }
    setShowDetails(Boolean(query) || filter !== 'all' || activeRegion !== 'all');
  }, [Boolean(query), filter, activeRegion]);
  const chooseLayout = (layout: ViewLayoutMode) => {
    if (showHeadlineView) chooseHeadlineMode(false);
    setViewMode(layout);
    setFocusedIdx(null);
    try { localStorage.setItem('hattys_layout_v2', layout); } catch {}
  };
  const toggleViewMode = () => {
    if (showHeadlineView) return chooseHeadlineMode(false);
    chooseLayout(viewMode === 'front' ? 'grid' : viewMode === 'grid' ? 'wire' : 'front');
  };

  // Modals & Navigation
  const [fearGreed, setFearGreed] = useState<FearGreedData | null>(null);
  const [showFearGreed, setShowFearGreed] = useState(false);
  const [showDoomsday, setShowDoomsday] = useState(false);
  const [showCatalysts, setShowCatalysts] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showDashboardModal, setShowDashboardModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [toolsMenuOrigin, setToolsMenuOrigin] = useState<'header' | 'tools' | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [refreshToast, setRefreshToast] = useState<{ message: string; active: boolean } | null>(null);
  const fetchSeqRef = useRef(0);
  const syncBusy = useRef(false);
  const [syncing, setSyncing] = useState(true);
  const [received, setReceived] = useState<number | null>(null);
  const [sourceHealth, setSourceHealth] = useState<SourceHealthEntry[]>([]);
  const bottomShellRef = useRef<HTMLDivElement | null>(null);

  // Perspective Comparator & Story Timeline Modal State
  const [perspectiveModalOpen, setPerspectiveModalOpen] = useState(false);
  const [perspectivePrimary, setPerspectivePrimary] = useState<Article | null>(null);
  const [perspectiveRelated, setPerspectiveRelated] = useState<Article[]>([]);
  const [perspectiveInitialTab, setPerspectiveInitialTab] = useState<'compare' | 'timeline'>('compare');

  // In-App Terminal Reader Drawer State
  const [storyPage,setStoryPage]=useState(()=>typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('page')==='story');
  const [readerArticle, setReaderArticle] = useState<Article | null>(null);
  const [hasOpenedReader, setHasOpenedReader] = useState(false);

  useEffect(() => {
    if (readerArticle && !hasOpenedReader) {
      setHasOpenedReader(true);
    }
  }, [readerArticle, hasOpenedReader]);

  // Feature 5: Terminal Snapshot Share Card Modal State
  const [snapshotArticle, setSnapshotArticle] = useState<Article | null>(null);

  // Feature 6: Keyboard Navigation & Shortcuts Cheat Sheet Modal State
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  // Feature 1: Daily Terminal Streak State
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState>(() => loadAndSyncDailyStreak());

  // Feature 3 + Feature 9: Community Sentiment Pulse Votes + Live Cross-User Crowd Tallies
  const [pulseVotes, setPulseVotes] = useState<Record<string, PulseVote>>(() => loadUserPulseVotes());
  const pulseVotesRef = useRef(pulseVotes);
  pulseVotesRef.current = pulseVotes;
  const [livePulseCounts, setLivePulseCounts] = useState<Record<string, LiveVoteTally>>({});
  const inFlightPulseVotesRef = useRef<Set<string>>(new Set());

  const handleVotePulse = useCallback((articleId: string, vote: PulseVote) => {
    const prevVote = pulseVotesRef.current[articleId] || null;
    const nextVote: PulseVote | null = prevVote === vote ? null : vote;

    setPulseVotes(prev => saveUserPulseVote(articleId, nextVote, prev));
    inFlightPulseVotesRef.current.add(articleId);

    // Optimistically update live crowd counts & persist to /api/community (Netlify Blobs in prod)
    setLivePulseCounts(prev => {
      const cur = prev[articleId] || { up: 0, down: 0 };
      const next = { up: cur.up, down: cur.down };
      if (prevVote === 'up' && next.up > 0) next.up -= 1;
      if (prevVote === 'down' && next.down > 0) next.down -= 1;
      if (nextVote === 'up') next.up += 1;
      if (nextVote === 'down') next.down += 1;
      return { ...prev, [articleId]: next };
    });

    postPulseVote(articleId, prevVote, nextVote)
      .then(synced => {
        if (synced) {
          setLivePulseCounts(prev => ({ ...prev, [articleId]: synced }));
        }
      })
      .finally(() => {
        inFlightPulseVotesRef.current.delete(articleId);
      });
  }, []);

  const handleOpenSnapshot = useCallback((article: Article) => {
    setSnapshotArticle(article);
  }, []);

  // Unified Feature 3 Audio Mini-Player
  const audioPlayer = useTerminalAudioPlayer();

  // Feature 1: Personal "MY RADAR" Watchlist State
  const [radarTerms, setRadarTerms] = useState<string[]>(() => loadRadarTerms(initialUrlParams.mode));
  const [radarInput, setRadarInput] = useState('');

  useEffect(() => {
    setRadarTerms(loadRadarTerms(mode));
    setRadarInput('');
  }, [mode]);

  const handleAddRadarTerm = useCallback(
    (rawTerm: string) => {
      const next = saveRadarTerms(mode, [...radarTerms, rawTerm]);
      setRadarTerms(next);
      setRadarInput('');
    },
    [mode, radarTerms]
  );

  const handleRemoveRadarTerm = useCallback(
    (termToRemove: string) => {
      const targetLower = termToRemove.toLowerCase();
      const next = saveRadarTerms(
        mode,
        radarTerms.filter(t => t.toLowerCase() !== targetLower)
      );
      setRadarTerms(next);
    },
    [mode, radarTerms]
  );

  const handleTickerSelectSymbol = useCallback((symbol: string) => {
    setQuery(prev => {
      const cleanPrev = prev.trim().replace(/^\$/, '').toLowerCase();
      return cleanPrev === symbol.toLowerCase() ? '' : symbol;
    });

    // Tapping an asset in a ticker must show what changed. When the reader has
    // already scrolled into the feed, bring the filtered list back under the header.
    window.setTimeout(() => {
      const feed = document.getElementById('main-feed');
      const topBar = document.getElementById('sticky-top-bar');
      if (!feed) return;
      const offset = (topBar?.getBoundingClientRect().height ?? 0) + 8;
      if (feed.getBoundingClientRect().top < offset) {
        const top = feed.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }, 90);
  }, []);

  // Feature 3 (Upgrade): Techmeme-Style "Group Duplicate Stories" Toggle (ON by default)
  const [groupDuplicates, setGroupDuplicates] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hattys_group_duplicates_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  const toggleGroupDuplicates = useCallback(() => {
    setGroupDuplicates(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hattys_group_duplicates_v1', next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);

  // Feature 8: Personal Radar Push Alerts ("Alert Only on My Desk Keywords")
  const [radarOnlyAlerts, setRadarOnlyAlerts] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hattys_radar_only_alerts_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleRadarOnlyAlerts = useCallback(() => {
    setRadarOnlyAlerts(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hattys_radar_only_alerts_v1', next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);

  // Feature 4: "Signal Only" Anti-Clickbait Filter Toggle
  const [signalOnly, setSignalOnly] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hattys_signal_only_v1') === '1';
    } catch {
      return false;
    }
  });

  const toggleSignalOnly = useCallback(() => {
    setSignalOnly(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hattys_signal_only_v1', next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);

  // Feature 2 + Feature 9: Daily 24h Market Call + Live Cross-User Crowd Score
  const [liveSyncedSymbols, setLiveSyncedSymbols] = useState<Set<string>>(() => new Set());
  const [dailyCalls, setDailyCalls] = useState<DailyCallRecord[]>(() => loadDailyCalls());
  const [dailyCallCrowd, setDailyCallCrowd] = useState<DailyCallCrowdData | null>(null);

  const callDay = getLocalDateStr();
  const crowdRequest = useRef(0);
  useEffect(() => {
    const request = ++crowdRequest.current;
    let cancelled = false;
    setDailyCallCrowd(null);
    const today = getLocalDateStr();
    fetchDailyCallCrowd(mode, today).then(data => {
      if (!cancelled && request === crowdRequest.current && data) {
        setDailyCallCrowd(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, callDay]);

  // Notifications State
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hattys_notifications_enabled') === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted';
    } catch {
      return false;
    }
  });
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    return typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
  });
  const [notificationSuccessToast, setNotificationSuccessToast] = useState<string | null>(null);

  // Responsive Device Breakpoint for Display Ads (>= 1024px is desktop)
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth >= 1024;
      setIsDesktop(prev => (prev !== desktop ? desktop : prev));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 60-Second Morning Brief state (persisted)
  const [showBrief, setShowBrief] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hattys_brief_collapsed') === '0';
    } catch {
      return true;
    }
  });

  // The compact front-page brief is the default. The full 60-second brief
  // (streak, catch-up, daily call) opens on demand so it is not duplicated.
  const [showFullBrief, setShowFullBrief] = useState(false);

  useEffect(() => {
    if (!showFullBrief) return;
    document.getElementById('full-brief')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [showFullBrief]);

  const toggleBrief = () => {
    setShowBrief(prev => {
      const next = !prev;
      try {
        localStorage.setItem('hattys_brief_collapsed', next ? '0' : '1');
      } catch {}
      return next;
    });
    setShowFullBrief(false);
  };

  // Saved and My Desk/Radar are fresh top-level views: clear search and region so
  // the tab shows the full queue instead of an empty filtered slice.
  const handleSetFilter = useCallback((nextFilter: string) => {
    if (nextFilter === 'saved' || nextFilter === 'radar') {
      if (nextFilter === 'saved') setSavedScope('all');
      setQuery('');
      setActiveRegion('all');
    }
    setFilter(nextFilter);
  }, []);

  // Saved / Read-Later Queue (persisted in localStorage)
  const [savedScope, setSavedScope] = useState<SavedScope>('all');
  const savedOrganization = useSavedStoryOrganization();
  const {read:savedReadMarks, memberships:savedMemberships, setRead:setSavedRead, assign:assignSavedStory, forget:forgetSavedStory} = savedOrganization;
  const [savedArticles, setSavedArticles] = useState<Article[]>(() => {
    try {
      const raw = localStorage.getItem('hattys_saved_articles_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((a: any) => ({ ...a, date: safeParseDate(a.date) }));
        }
      }
    } catch {}
    return [];
  });

  const savedIds = useMemo(() => new Set(savedArticles.map(a => a.id)), [savedArticles]);
  const savedIdsRef = useRef(savedIds);
  savedIdsRef.current = savedIds;

  const modeSavedArticles = useMemo(
    () => savedArticles.filter(a => !a.mode || a.mode === mode),
    [savedArticles, mode]
  );

  // Feature 4: Recently Read History & Already-Read Dimming (persisted in localStorage)
  const [readHistory, setReadHistory] = useState<Article[]>(() => {
    try {
      const raw = localStorage.getItem('hattys_read_history_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((a: any) => ({ ...a, date: safeParseDate(a.date) }));
        }
      }
    } catch {}
    return [];
  });

  const readIds = useMemo(() => new Set(readHistory.map(a => a.id)), [readHistory]);

  const savedIsRead = useCallback((id: string) => savedReadMarks[id] === true, [savedReadMarks]);
  const modeSavedReadIds = useMemo(() => new Set(modeSavedArticles.filter(article => savedIsRead(article.id)).map(article => article.id)), [modeSavedArticles, savedIsRead]);
  const savedCollectionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of modeSavedArticles) {
      const id = savedMemberships[article.id];
      if (id) counts.set(id, (counts.get(id) || 0) + 1);
    }
    return counts;
  }, [modeSavedArticles, savedMemberships]);

  const toggleSaveArticle = useCallback((article: Article) => {
    if (savedIdsRef.current.has(article.id)) forgetSavedStory(article.id);
    else if (readIds.has(article.id)) setSavedRead(article.id, true, true);
    setSavedArticles(previous => {
      const exists = previous.some(item => item.id === article.id);
      const updated = exists ? previous.filter(item => item.id !== article.id) : [article, ...previous];
      try { localStorage.setItem('hattys_saved_articles_v1', JSON.stringify(updated)); } catch {}
      return updated;
    });
  }, [readIds, forgetSavedStory, setSavedRead]);

  const renderSavedActions = (article: Article) => (
    <SavedStoryActions article={article} read={savedIsRead(article.id)} collectionId={savedMemberships[article.id]}
      collections={savedOrganization.collections}
      onRead={value => {
        setSavedRead(article.id, value);
        if (value && savedScope === 'unread') document.getElementById('saved-unread-filter')?.focus();
      }}
      onAssign={collectionId => {
        assignSavedStory(article.id, collectionId);
        if (savedScope.startsWith('collection:') && savedScope !== `collection:${collectionId}`) {
          document.querySelector<HTMLSelectElement>('[data-saved-collection-filter]')?.focus();
        }
      }}
    />
  );

  const markArticleAsRead = useCallback((article: Article) => {
    if (savedIdsRef.current.has(article.id)) setSavedRead(article.id, true);
    setReadHistory(prev => {
      const filteredPrev = prev.filter(item => item.id !== article.id);
      const updated = [article, ...filteredPrev].slice(0, 60);
      try {
        localStorage.setItem('hattys_read_history_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, [setSavedRead]);

  const clearReadHistory = useCallback(() => {
    setReadHistory([]);
    try {
      localStorage.removeItem('hattys_read_history_v1');
    } catch {}
    setRefreshToast({ message: '✓ Recently read history cleared', active: false });
    if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
    refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2200);
  }, []);

  const modeReadHistory = useMemo(
    () => readHistory.filter(a => !a.mode || a.mode === mode),
    [readHistory, mode]
  );

  // Feature 1: Track "Since You Last Checked" Watermark Timestamp per Mode
  const [lastVisitTime, setLastVisitTime] = useState<number>(() => loadLastCaughtUpTimestamp(initialUrlParams.mode));

  useEffect(() => {
    setLastVisitTime(loadLastCaughtUpTimestamp(mode));
  }, [mode]);

  const handleMarkCaughtUp = useCallback(() => {
    const now = Date.now();
    const watermark = articlesRef.current.reduce(
      (maxTs, a) => (!a.mode || a.mode === mode ? Math.max(maxTs, a.date.getTime()) : maxTs),
      now
    );
    saveCaughtUpTimestamp(mode, watermark);
    setLastVisitTime(watermark);
    setDailyStreak(markDailyStreakCaughtUp());
    setFilter(prev => (prev === 'new' || prev === 'catchup' ? 'all' : prev));
    setCatchUpDismissed(true);
    setRefreshToast({ message: '✓ All caught up! Returned to full live wire.', active: false });
    if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
    refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2600);
  }, [mode]);

  // PWA Standalone App State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;
      if (standalone && typeof document !== 'undefined') {
        document.body.classList.add('pwa-installed');
      }
      return standalone;
    }
    return false;
  });
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const userAgent = window.navigator.userAgent.toLowerCase();
      setIsIOS(/iphone|ipad|ipod/.test(userAgent));

      const handleBeforeInstallPrompt = (e: Event) => {
        e.preventDefault();
        setDeferredPrompt(e);
      };

      const handleAppInstalled = () => {
        setIsInstalled(true);
        setDeferredPrompt(null);
        document.body.classList.add('pwa-installed');
      };

      const standaloneMql = window.matchMedia('(display-mode: standalone)');
      const handleStandaloneChange = (ev: MediaQueryListEvent) => {
        if (ev.matches) {
          setIsInstalled(true);
          document.body.classList.add('pwa-installed');
        }
      };

      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.addEventListener('appinstalled', handleAppInstalled);
      standaloneMql.addEventListener?.('change', handleStandaloneChange);
      return () => {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.removeEventListener('appinstalled', handleAppInstalled);
        standaloneMql.removeEventListener?.('change', handleStandaloneChange);
      };
    }
  }, []);

  // Personalized Dashboard & Feed Settings State
  const [dashboardSettings, setDashboardSettings] = useState(DEFAULT_DASHBOARD_SETTINGS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('hattys_dashboard_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        setDashboardSettings({
          ...DEFAULT_DASHBOARD_SETTINGS,
          ...parsed,
          cryptoCategories: Array.isArray(parsed.cryptoCategories) ? parsed.cryptoCategories : DEFAULT_DASHBOARD_SETTINGS.cryptoCategories,
          cryptoHidden: Array.isArray(parsed.cryptoHidden) ? parsed.cryptoHidden : [],
          worldCategories: Array.isArray(parsed.worldCategories) ? parsed.worldCategories : DEFAULT_DASHBOARD_SETTINGS.worldCategories,
          worldHidden: Array.isArray(parsed.worldHidden) ? parsed.worldHidden : [],
          pinnedSources: Array.isArray(parsed.pinnedSources) ? parsed.pinnedSources : [],
          mutedSources: Array.isArray(parsed.mutedSources) ? parsed.mutedSources : [],
        });
      }
    } catch {}
  }, []);

  const updateDashboardSettings = useCallback((newSettings: typeof DEFAULT_DASHBOARD_SETTINGS) => {
    setDashboardSettings(newSettings);
    try {
      localStorage.setItem('hattys_dashboard_settings', JSON.stringify(newSettings));
    } catch {}
  }, []);

  const pinnedSourcesSet = useMemo(
    () => new Set((dashboardSettings.pinnedSources || []).map(s => s.toLowerCase())),
    [dashboardSettings.pinnedSources]
  );

  const mutedSourcesSet = useMemo(
    () => new Set((dashboardSettings.mutedSources || []).map(s => s.toLowerCase())),
    [dashboardSettings.mutedSources]
  );

  const handleTogglePinSource = useCallback((srcName: string) => {
    setDashboardSettings(prev => {
      const pinned = Array.isArray(prev.pinnedSources) ? prev.pinnedSources : [];
      const muted = Array.isArray(prev.mutedSources) ? prev.mutedSources : [];
      const lower = srcName.toLowerCase();
      const isAlreadyPinned = pinned.some(s => s.toLowerCase() === lower);
      const nextPinned = isAlreadyPinned
        ? pinned.filter(s => s.toLowerCase() !== lower)
        : [...pinned, srcName];
      const nextMuted = !isAlreadyPinned
        ? muted.filter(s => s.toLowerCase() !== lower)
        : muted;
      const updated = { ...prev, pinnedSources: nextPinned, mutedSources: nextMuted };
      try {
        localStorage.setItem('hattys_dashboard_settings', JSON.stringify(updated));
      } catch {}
      setRefreshToast({
        message: isAlreadyPinned
          ? `Unpinned ${srcName}`
          : `📌 Pinned ${srcName} — prioritized at the top of each recency bracket`,
        active: false,
      });
      if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
      refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2600);
      return updated;
    });
  }, []);

  const handleMuteSource = useCallback((srcName: string) => {
    setDashboardSettings(prev => {
      const pinned = Array.isArray(prev.pinnedSources) ? prev.pinnedSources : [];
      const muted = Array.isArray(prev.mutedSources) ? prev.mutedSources : [];
      const lower = srcName.toLowerCase();
      if (muted.some(s => s.toLowerCase() === lower)) return prev;
      const nextMuted = [...muted, srcName];
      const nextPinned = pinned.filter(s => s.toLowerCase() !== lower);
      const updated = { ...prev, pinnedSources: nextPinned, mutedSources: nextMuted };
      try {
        localStorage.setItem('hattys_dashboard_settings', JSON.stringify(updated));
      } catch {}
      setRefreshToast({
        message: `🔇 Muted ${srcName} — manage or unmute outlets anytime in Customize`,
        active: false,
      });
      if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
      refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 3000);
      return updated;
    });
  }, []);

  // Unified Real-Time Market Quotes (Single Central Source of Truth).
  // Starts empty on purpose: the UI shows "—" until /api/market or the Coinbase feed
  // returns a real quote. Never seed this with illustrative numbers.
  const [marketQuotes, setMarketQuotes] = useState<Record<string, { price: number; change24h: number; formatted: string }>>({});
  const [marketMeta, setMarketMeta] = useState<{ asOf: string | null; delayed: boolean; okCount: number; error: boolean }>({
    asOf: null,
    delayed: false,
    okCount: 0,
    error: false,
  });

  const quoteTimes = useRef<Record<string, number>>({});
  const handleBatchPriceTick = useCallback((updates: Record<string, { price: number; change?: number; formatted: string; at:number }>) => {
    const incomingSyms = Object.keys(updates).filter(k => Number.isFinite(updates[k].price) && updates[k].price > 0);
    for (const symbol of incomingSyms) quoteTimes.current[symbol] = updates[symbol].at;
    if (incomingSyms.length > 0) {
      setLiveSyncedSymbols(prev => {
        let missing = false;
        for (const s of incomingSyms) {
          if (!prev.has(s)) {
            missing = true;
            break;
          }
        }
        if (!missing) return prev;
        const next = new Set(prev);
        for (const s of incomingSyms) next.add(s);
        return next;
      });
    }
    setMarketQuotes(prev => {
      let changed = false;
      const next = { ...prev };
      for (const [sym, data] of Object.entries(updates)) {
        if (!Number.isFinite(data.price) || data.price <= 0) continue;
        const cur = prev[sym];
        // A tick without a real 24h change must never invent 0.00%. Preserve any known
        // change, or store NaN (UI components omit the % badge when change24h is non-finite).
        const hasIncomingChange = typeof data.change === 'number' && Number.isFinite(data.change);
        const nextChange = hasIncomingChange
          ? (data.change as number)
          : (cur && Number.isFinite(cur.change24h) ? cur.change24h : Number.NaN);
        if (!cur || cur.price !== data.price || !Object.is(cur.change24h, nextChange)) {
          changed = true;
          next[sym] = { price: data.price, change24h: nextChange, formatted: data.formatted };
        }
      }
      return changed ? next : prev;
    });
  }, []);

  // Single centralized market quote sync from /api/market
  useEffect(() => {
    let isMounted = true;
    const syncQuotes = async (force = false) => {
      try {
        const bust = force ? `?_t=${Date.now()}&nocache=1` : '';
        const res = await fetch(`/api/market${bust}`, {
          cache: force ? 'no-store' : 'default'
        });
        if (!res.ok) {
          if (isMounted) setMarketMeta(prev => ({ ...prev, error: true }));
          return;
        }
        const data = await res.json();
        if (!data || !isMounted) return;
        setMarketMeta({
          asOf: typeof data.asOf === 'string' ? data.asOf : new Date().toISOString(),
          delayed: Boolean(data.delayed),
          okCount: Number(data.okCount) || 0,
          error: false,
        });

        if (data.stale) {
          setMarketMeta(prev => ({ ...prev, error: true }));
          return;
        }
        const arrivedSyms: string[] = [];
        const streaming = new Set(Object.keys(data.crypto || {}).filter(k => Date.now() - quoteTimes.current[k] < 20000));
        for (const group of [data.crypto, data.commodities, data.stocks]) {
          for (const [symbol, quote] of Object.entries(group || {}) as [string, any][]) {
            if (streaming.has(symbol) || !Number.isFinite(quote?.price) || quote.price <= 0) continue;
            arrivedSyms.push(symbol);
            quoteTimes.current[symbol] = Date.parse(data.asOf) || Date.now();
          }
        }
        setMarketQuotes(prev => {
          const next = { ...prev };
          for (const group of [data.crypto, data.commodities, data.stocks]) {
            if (!group) continue;
            for (const [k, v] of Object.entries(group as Record<string, any>)) {
              if (streaming.has(k) || !Number.isFinite(v?.price) || v.price <= 0) continue;
              // A new price is not evidence that an earlier percentage still applies.
              const change24h = Number.isFinite(v.change24h) ? v.change24h : Number.NaN;
              next[k] = { price: v.price, change24h, formatted: v.formatted };
            }
          }
          return next;
        });

        if (arrivedSyms.length > 0 && isMounted) {
          setLiveSyncedSymbols(prev => {
            let missing = false;
            for (const s of arrivedSyms) {
              if (!prev.has(s)) {
                missing = true;
                break;
              }
            }
            if (!missing) return prev;
            const next = new Set(prev);
            for (const s of arrivedSyms) next.add(s);
            return next;
          });
        }
      } catch {
        if (isMounted) setMarketMeta(prev => ({ ...prev, error: true }));
      }
    };

    syncQuotes();
    const interval = setInterval(() => syncQuotes(false), 30000);
    const handleRefresh = () => syncQuotes(true);
    window.addEventListener('refresh-market-data', handleRefresh);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('refresh-market-data', handleRefresh);
    };
  }, []);

  // Feature 2: Auto-resolve any previous day's 24h Market Call once live quotes arrive
  useEffect(() => {
    if (liveSyncedSymbols.size === 0) return;
    const { calls: resolvedCalls, changed } = resolveDueDailyCalls(dailyCalls, marketQuotes, liveSyncedSymbols, quoteTimes.current);
    if (changed) {
      setDailyCalls(resolvedCalls);
    }
  }, [marketQuotes, liveSyncedSymbols, dailyCalls]);

  const dailyCallStats = computeDailyCallStats(dailyCalls, mode);

  const handleSubmitDailyCall = useCallback(
    (direction: 'up' | 'down') => {
      const sym: 'BTC' | 'SPY' = mode === 'world' ? 'SPY' : 'BTC';
      if (!liveSyncedSymbols.has(sym) || !(Date.now() - quoteTimes.current[sym] < 180000)) return;
      const quote = marketQuotes[sym];
      if (!quote || !quote.price) return;

      const today = getLocalDateStr();
      const alreadyCalledToday = dailyCalls.some(c => c.id === `${mode}-${today}`);
      setDailyCalls(prev => submitDailyCall(prev, mode, direction, quote.price));

      if (!alreadyCalledToday) {
        const request = ++crowdRequest.current;
        postDailyCallCrowd(mode, today, direction).then(synced => {
          if (request === crowdRequest.current) setDailyCallCrowd(synced);
        });
      }

      setRefreshToast({
        message: `🎯 Locked ${sym} ${direction === 'up' ? '▲ HIGHER' : '▼ LOWER'} @ ${quote.formatted} — scores after 24 hours!`,
        active: false,
      });
      if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
      refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 3200);
    },
    [mode, liveSyncedSymbols, marketQuotes, dailyCalls]
  );

  // Monitor scroll for Back-to-Top Floating Button
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 350);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Publish the live fixed-bottom height (mobile tab bar + market ticker) so the
  // audio player, toast and back-to-top button never overlap it.
  useEffect(() => {
    const el = bottomShellRef.current;
    if (!el) return;
    const publishHeight = () => {
      document.documentElement.style.setProperty(
        '--bottom-shell-h',
        `${Math.round(el.getBoundingClientRect().height)}px`
      );
    };
    publishHeight();
    // The ticker can change the shell height after the first paint (quotes load,
    // fonts settle); the timer is a fallback for browsers where ResizeObserver is delayed.
    const fallbackTimer = window.setTimeout(publishHeight, 1500);
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        window.clearTimeout(fallbackTimer);
        document.documentElement.style.removeProperty('--bottom-shell-h');
      };
    }
    const observer = new ResizeObserver(publishHeight);
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
      document.documentElement.style.removeProperty('--bottom-shell-h');
    };
  }, [mode]);

  // Map raw RSS items for a feed into normalized Article objects (with Dual-Signal World Regions & Strict Crypto Gate)
  const mapRawItemsToArticles = useCallback((items: any[], feed: FeedConfig, targetMode: AppMode): Article[] => {
    if (!Array.isArray(items)) return [];
    const out: Article[] = [];
    const articleIds = new Set<string>();
    const sliceLimit = targetMode === 'crypto' ? 22 : 18;

    for (let idx = 0; idx < Math.min(items.length, sliceLimit); idx++) {
      const i = items[idx];
      if (typeof i?.title !== 'string' || !i.title.trim()) continue;
      const rawTitle = i.title.trim();
      const title = cleanWireTitle(rawTitle);
      if (!title) continue;
      const rawBodyHtml = i.contentEncoded || i.content || i.description || i.contentSnippet || '';
      const snippet = cleanWireSnippet(i.contentSnippet || i.description || '', title);
      const { fullText, readingMinutes } = extractReadableBody(rawBodyHtml, title);

      // Strict Crypto Relevance Gate: Reject off-topic world, general tech, gaming, or stock news in Crypto mode
      if (targetMode === 'crypto' && !isCryptoRelevantArticle(title, snippet, fullText)) {
        continue;
      }

      let img = pickFeedThumbnail(i);
      if (img && img.startsWith('http://')) {
        img = img.replace(/^http:\/\//i, 'https://');
      }

      const { primary, matched } = classifyArticle(title, snippet, feed.defaultCat, targetMode);
      const regions = targetMode === 'world' ? detectArticleRegions(title, snippet, feed.n, feed.region) : undefined;

      if (!img) {
        img = getEditorialPhoto(primary, title, targetMode);
      }

      const normId = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 36) || String(idx);

      const baseId = targetMode + '-' + feed.n + '-' + normId;
      let id = baseId;
      if (articleIds.has(id)) {
        let hash = 0;
        for (const char of String(i.link || title)) hash = (Math.imul(31, hash) + char.charCodeAt(0)) | 0;
        id += '-' + (hash >>> 0).toString(36);
      }
      articleIds.add(id);
      out.push({
        id,
        title,
        link: i.link || '#',
        img,
        date: safeParseDate(i.pubDate || i.isoDate),
        src: feed.n,
        primaryCat: primary,
        matchedCategories: matched,
        regions,
        snippet,
        fullText,
        readingMinutes,
        mode: targetMode
      });
    }

    return out;
  }, []);

  // Fetch individual feed with resilient 8.5s timeout
  const fetchFeed = useCallback(async (feed: FeedConfig, targetMode: AppMode, sources: Set<string>, results: Map<string, SourceResult>, forceRefresh = false): Promise<Article[]> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8500);

    try {
      const cacheBust = forceRefresh ? `&_t=${Date.now()}&nocache=1` : '';
      const response = await fetch(`/api/news?url=${encodeURIComponent(feed.u)}${cacheBust}`, {
        signal: controller.signal,
        cache: forceRefresh ? 'no-store' : 'default'
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (!data.items || !Array.isArray(data.items)) return [];

      const fetchedAt = verifiedFeedTime(response.headers.get('X-Feed-Fetched-At'));
      if (response.headers.get('X-Feed-Stale') === '1') {
        results.set(feed.u, { outcome: 'unavailable', fetchedAt });
        return [];
      }
      const items = mapRawItemsToArticles(data.items, feed, targetMode);
      results.set(feed.u, { outcome: items.length ? 'stories' : 'empty', fetchedAt });
      if (items.length) sources.add(feed.u);
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timeoutId);
    }
  }, [mapRawItemsToArticles]);

  // Fetch a batch of up to 7 feeds in a single /api/news?urls=... invocation (~80% fewer Netlify Function calls)
  const fetchFeedBatch = useCallback(async (batch: FeedConfig[], targetMode: AppMode, sources: Set<string>, results: Map<string, SourceResult>, forceRefresh = false): Promise<Article[]> => {
    if (batch.length === 0) return [];
    if (batch.length === 1) return fetchFeed(batch[0], targetMode, sources, results, forceRefresh);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);

    try {
      const urlsPayload = JSON.stringify(batch.map(f => f.u));
      const cacheBust = forceRefresh ? `&_t=${Date.now()}&nocache=1` : '';
      const response = await fetch(`/api/news?urls=${encodeURIComponent(urlsPayload)}${cacheBust}`, {
        signal: controller.signal,
        cache: forceRefresh ? 'no-store' : 'default'
      });
      if (!response.ok) {
        const fallbackResults = await Promise.all(batch.map(f => fetchFeed(f, targetMode, sources, results, forceRefresh)));
        return fallbackResults.flat();
      }

      const data = await response.json();
      if (!data || !data.results || typeof data.results !== 'object') {
        const fallbackResults = await Promise.all(batch.map(f => fetchFeed(f, targetMode, sources, results, forceRefresh)));
        return fallbackResults.flat();
      }

      const articlesOut: Article[] = [];
      for (const feed of batch) {
        const entry = data.results[feed.u];
        const fetchedAt = verifiedFeedTime(entry?.fetchedAt);
        if (entry && !entry.stale && Array.isArray(entry.items)) {
          const items = mapRawItemsToArticles(entry.items, feed, targetMode);
          results.set(feed.u, { outcome: items.length ? 'stories' : 'empty', fetchedAt });
          if (items.length) sources.add(feed.u);
          articlesOut.push(...items);
        } else {
          results.set(feed.u, { outcome: 'unavailable', fetchedAt });
        }
      }
      return articlesOut;
    } catch {
      clearTimeout(timeoutId);
      const fallbackResults = await Promise.all(batch.map(f => fetchFeed(f, targetMode, sources, results, forceRefresh)));
      return fallbackResults.flat();
    } finally {
      clearTimeout(timeoutId);
    }
  }, [fetchFeed, mapRawItemsToArticles]);

  // Batched Multi-Source & Rotating Discovery Pool Aggregator (Ultra-Fast First Paint + Regional Diversity)
  const loadNews = useCallback(async (force = false) => {
    const reqId = ++fetchSeqRef.current;
    syncBusy.current = true;
    setSyncing(true);
    const sources = new Set<string>();
    const results = new Map<string, SourceResult>();
    const targetMode = mode;
    const previous = articlesRef.current.filter(article => article.mode === targetMode);
    if (articlesRef.current.length === 0) setLoading(true);
    const allModeFeeds = targetMode === 'world' ? WORLD_FEEDS : CRYPTO_FEEDS;
    const seed = rotationSeedRef.current;

    // Separate Core vs Extended Rotating Feeds
    const coreFeeds = allModeFeeds.filter(f => f.tier !== 'extended');
    const extendedFeeds = allModeFeeds.filter(f => f.tier === 'extended');

    // Rotate extended discovery feeds by seed so every refresh prioritizes a fresh regional/discovery cohort first
    const shift = extendedFeeds.length > 0 ? seed % extendedFeeds.length : 0;
    const rotatedExtended = [
      ...extendedFeeds.slice(shift),
      ...extendedFeeds.slice(0, shift),
    ];

    const activeFeeds = [...coreFeeds, ...rotatedExtended];

    // Group into batches of 6 feeds per HTTP call (cuts 36+ feed requests down to 6 batched calls)
    const BATCH_SIZE = 6;
    const batches: FeedConfig[][] = [];
    for (let i = 0; i < activeFeeds.length; i += BATCH_SIZE) {
      batches.push(activeFeeds.slice(i, i + BATCH_SIZE));
    }

    try {
      const accumulated: Article[] = [];
      const seen = new Set<string>();
      let hasFlushedEarly = articlesRef.current.length > 0;

      const batchPromises = batches.map(async (batch) => {
        try {
          const batchArticles = await fetchFeedBatch(batch, targetMode, sources, results, force);
          if (reqId !== fetchSeqRef.current) return;

          for (const a of batchArticles) {
            const normKey = storyKey(a);
            if (!seen.has(normKey)) {
              seen.add(normKey);
              accumulated.push(a);
            }
          }

          // Progressive Early Flush: As soon as the first batch returns 16+ dispatches, display immediately!
          if (!hasFlushedEarly && accumulated.length >= 16) {
            hasFlushedEarly = true;
            const earlyInterleaved = interleaveArticlesByDiversity(accumulated, [], seed);
            setArticles(earlyInterleaved);
            setLoading(false);
          }
        } catch {}
      });

      // Zero-Credit Browser-Direct Live Flash Wires (USGS Earthquakes in World mode + Hacker News Front-Page Tech/Crypto)
      const flashPromises: Promise<void>[] = [
        fetchHackerNewsFlashWire(targetMode)
          .then((hnArticles) => {
            if (reqId !== fetchSeqRef.current) return;
            for (const a of hnArticles) {
              const normKey = storyKey(a);
              if (!seen.has(normKey)) {
                seen.add(normKey);
                accumulated.push(a);
              }
            }
          })
          .catch(() => {}),
      ];

      if (targetMode === 'world') {
        flashPromises.push(
          fetchUsgsEarthquakeWire()
            .then((usgsArticles) => {
              if (reqId !== fetchSeqRef.current) return;
              for (const a of usgsArticles) {
                const normKey = storyKey(a);
                if (!seen.has(normKey)) {
                  seen.add(normKey);
                  accumulated.push(a);
                }
              }
            })
            .catch(() => {})
        );
      }

      await Promise.allSettled([...batchPromises, ...flashPromises]);
      if (reqId !== fetchSeqRef.current) return;

      const healthyPublishers = new Set(activeFeeds.filter(feed => sources.has(feed.u)).map(feed => feed.n));
      if (accumulated.length > 0) {
        const interleaved = interleaveArticlesByDiversity(accumulated, [], seed);
        // Leave some space for available coverage from publishers temporarily offline.
        const limit = previous.some(article => !healthyPublishers.has(article.src) && !['USGS Seismic Wire', 'Hacker News Wire'].includes(article.src)) ? 230 : 260;
        let capped = interleaved.slice(0, limit);

        // Guarantee Zero-Credit Flash Wires (USGS Seismic & Hacker News) and under-represented global regions are never evicted by the 260-story cap
        if (interleaved.length > limit) {
          const includedIds = new Set(capped.map(a => a.id));
          const extraReserved: Article[] = [];

          // 1. Always retain fetched USGS Seismic Wire & Hacker News Wire dispatches
          for (const art of interleaved.slice(limit)) {
            if (
              !includedIds.has(art.id) &&
              (art.src === 'USGS Seismic Wire' || art.src === 'Hacker News Wire')
            ) {
              includedIds.add(art.id);
              extraReserved.push(art);
            }
          }

          // 2. Guarantee minimum regional representation in World mode so Africa & LatAm dispatches are never evicted by volume
          if (targetMode === 'world') {
            for (const regionKey of ['africa', 'latin-america', 'middle-east', 'asia-pacific'] as WorldRegionId[]) {
              let countInCapped =
                capped.filter(a => a.regions?.includes(regionKey)).length +
                extraReserved.filter(a => a.regions?.includes(regionKey)).length;
              if (countInCapped < 18) {
                for (const art of interleaved.slice(limit)) {
                  if (!includedIds.has(art.id) && art.regions?.includes(regionKey)) {
                    includedIds.add(art.id);
                    extraReserved.push(art);
                    countInCapped++;
                    if (countInCapped >= 18) break;
                  }
                }
              }
            }
          }

          if (extraReserved.length > 0) {
            capped = [...capped.slice(0, Math.max(0, limit - extraReserved.length)), ...extraReserved];
          }
        }

        // Flash wires can still provide headlines during a publisher-feed outage.
        const coverage = retainPreviousCoverage(sources.size ? capped : capped.slice(0, 30), previous, healthyPublishers);
        setArticles(coverage);
        if (sources.size) {
          saveArticlesCache(targetMode, coverage);
          lastFeedTime(targetMode, Date.now());
        }
      }
    } catch (err) {
      sources.clear();
      console.error('Failed to aggregate feeds', err);
    } finally {
      if (reqId === fetchSeqRef.current) {
        syncBusy.current = false;
        setReceived(sources.size);
        setSourceHealth(summarizeSources(targetMode, allModeFeeds, results));
        setSyncing(false);
        setLoading(false);
      }
    }
  }, [mode, fetchFeedBatch]);

  const fetchFearGreed = async () => {
    try {
      const res=await fetch('https://api.alternative.me/fng/?limit=31',{signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error('Sentiment unavailable');
      setFearGreed(sentimentHistory((await res.json()).data,Date.now()));
    } catch { setFearGreed(null) }
  };
  useEffect(()=>{
    if(mode!=='crypto')return;
    const id=setInterval(fetchFearGreed,3600000);
    return ()=>clearInterval(id);
  },[mode]);

  const handleManualRefresh = async () => {
    if (syncBusy.current) return;

    // Smoothly scroll back to the beginning of the page
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;

    // Reset pagination limit so user sees top stories immediately
    setDisplayLimit(24);
    if (filter === 'saved') {
      setFilter('all');
    }

    // Advance diversity rotation seed so every manual refresh rotates discovery sources & publisher queue order
    rotationSeedRef.current += 1;
    setRotationSeed(rotationSeedRef.current);

    if (mode === 'world') window.dispatchEvent(new CustomEvent('refresh-market-data'));
    else fetchFearGreed();
    await loadNews(true);
  };

  // Native Notification triggers
  const triggerNativeNotification = useCallback(async (title: string, body: string, url: string, tag: string) => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, {
            body,
            icon: '/favicon.svg',
            badge: '/favicon-32x32.png',
            tag: tag || 'hattys-breaking-alert',
            data: { url: url || '/' },
            vibrate: [200, 100, 200]
          } as any);
          return true;
        }
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const notif = new Notification(title, {
          body,
          icon: '/favicon.svg',
          tag: tag || 'hattys-breaking-alert',
          data: { url: url || '/' }
        });
        notif.onclick = () => {
          window.focus();
          if (url && url !== '#') window.open(url, '_blank');
        };
        return true;
      }
    } catch (e) {
      console.error('Notification dispatch failed', e);
    }
    return false;
  }, []);

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      alert('Web Notifications are not supported in this browser.');
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setNotificationPermission(perm);
      if (perm === 'granted') {
        setNotificationsEnabled(true);
        localStorage.setItem('hattys_notifications_enabled', '1');
        setNotificationSuccessToast('🔔 Breaking news alerts activated! You will receive notifications for major stories.');
        triggerNativeNotification(
          "🚨 HATTY'S NEWS // ALERTS ACTIVE",
          "You will now receive instant notifications when top breaking news dispatches drop.",
          window.location.href,
          'hattys-activated'
        );
        if (notifToastTimerRef.current) window.clearTimeout(notifToastTimerRef.current);
        notifToastTimerRef.current = window.setTimeout(() => setNotificationSuccessToast(null), 4000);
      } else if (perm === 'denied') {
        setNotificationsEnabled(false);
        localStorage.setItem('hattys_notifications_enabled', '0');
      }
    } catch (e) {
      console.error('Permission request failed', e);
    }
  };

  const toggleNotifications = async () => {
    if (!notificationsEnabled) {
      await requestNotificationPermission();
    } else {
      setNotificationsEnabled(false);
      localStorage.setItem('hattys_notifications_enabled', '0');
      setNotificationSuccessToast('🔕 Breaking news alerts turned off.');
      if (notifToastTimerRef.current) window.clearTimeout(notifToastTimerRef.current);
      notifToastTimerRef.current = window.setTimeout(() => setNotificationSuccessToast(null), 3000);
    }
  };

  const handleTestNotification = async () => {
    if (notificationPermission !== 'granted') {
      await requestNotificationPermission();
      return;
    }
    const radarSample =
      radarOnlyAlerts && radarTerms.length > 0
        ? articles.find(a => matchesAnyRadarTerm(a, radarTerms))
        : undefined;
    const sample = radarSample || articles[0];
    const matchedTerm =
      radarSample && radarTerms.length > 0
        ? radarTerms.find(t => matchesSingleRadarTerm(radarSample, t))
        : undefined;
    const testTitle = matchedTerm && sample
      ? `📡 MY DESK [${matchedTerm.toUpperCase()}] • ${sample.src}`
      : sample
        ? `🚨 BREAKING [${sample.src}]`
        : "🚨 HATTY'S NEWS // TEST ALERT";
    const testBody = sample ? sample.title : "This is a test breaking notification from Hatty's News Terminal.";
    const testUrl = sample ? sample.link : window.location.href;

    await triggerNativeNotification(testTitle, testBody, testUrl, 'test-alert-' + Date.now());
    setNotificationSuccessToast(
      matchedTerm
        ? `Test My Desk alert dispatched for "${matchedTerm.toUpperCase()}"!`
        : 'Test alert dispatched to your device!'
    );
    if (notifToastTimerRef.current) window.clearTimeout(notifToastTimerRef.current);
    notifToastTimerRef.current = window.setTimeout(() => setNotificationSuccessToast(null), 3000);
  };

  // Establish a separate notification history per edition and watchlist.
  useEffect(() => {
    if (!notificationsEnabled || syncing || !received || !articles.length) return;
    if (radarOnlyAlerts && !radarTerms.length) return;
    try {
      const scope = radarOnlyAlerts ? JSON.stringify(radarTerms) : 'all';
      const matches = articles.filter(a => a.mode === mode && !mutedSourcesSet.has(a.src.toLowerCase()) && (!radarOnlyAlerts || matchesAnyRadarTerm(a, radarTerms)));
      const story = alertCandidate(matches, 'hattys_alerts_v2_' + mode + '_' + scope);
      if (!story) return;
      const key='hattys_last_news_'+mode;
      const now=new Date();
      if(!canNotify(settings.prefs,now,Number(localStorage.getItem(key)))) return;
      localStorage.setItem(key,String(now.getTime()));
      const label = radarOnlyAlerts ? 'MY DESK' : 'BREAKING';
      triggerNativeNotification(label + ' · ' + story.src, story.title, story.link, 'news-' + story.id);
    } catch {}
  }, [articles, notificationsEnabled, radarOnlyAlerts, radarTerms, mode, triggerNativeNotification, syncing, received, settings.prefs, mutedSourcesSet]);

  useEffect(() => scheduleNewsRefresh(() => {
    if (!syncBusy.current) void loadNews(false);
  }), [loadNews]);

  // Mode Switch & Refresh Effect
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;

    loadNews(false);

    if (mode === 'crypto') {
      fetchFearGreed();
    } else {
      window.dispatchEvent(new CustomEvent('refresh-market-data'));
    }
  }, [mode, loadNews]);

  // Theme & App Mode Sync (dark/light + crypto red vs world blue accent theme)
  useEffect(() => {
    document.body.classList.toggle('world-mode', mode === 'world');
    try {
      localStorage.setItem('hattys_theme', isDark ? 'dark' : 'light');
    } catch {}
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'world' ? '#060a14' : '#030303');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#f8fafc');
    }
  }, [isDark, mode]);

  // Mode Switch Handler
  const handleModeSwitch = (newMode: AppMode,nextTech=false) => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;

    if(newMode!==mode||tech!==nextTech)setHub('')
    if(newMode===mode&&tech!==nextTech){
      const url=new URL(window.location.href)
      url.search='?mode=world'+(nextTech?'&edition=tech':'')
      window.history.replaceState({},'',url)
      setTech(nextTech);setActiveRegion('all');setFilter('all');setQuery('');setDisplayLimit(24);setMissingStory(null)
      pendingDeepLinkRef.current=null
      return
    }
    if (newMode === mode) {
      handleManualRefresh();
      return;
    }

    // Instantly load cached articles for the target mode, preventing cross-mode bleed
    const restored = loadCachedArticlesForMode(newMode);
    setMissingStory(null);
    ++fetchSeqRef.current;
    pendingDeepLinkRef.current = null;
    try {
      const url = new URL(window.location.href);
      for (const key of ['story', 'q', 'topic', 'source', 'page','desk','lesson','coin']) url.searchParams.delete(key);
      url.searchParams.set('mode', newMode);
      if(nextTech)url.searchParams.set('edition','tech');else url.searchParams.delete('edition');
      window.history.replaceState({}, '', url);
      localStorage.setItem('hattys_mode', newMode);
    } catch {}
    setReceived(null);
    setSourceHealth([]);
    setSyncing(true);
    setStoryPage(false);
    setReaderArticle(null);
    setArticles(restored);
    setLoading(restored.length === 0);
    setTech(nextTech);setMode(newMode);
    setFilter('all');
    setActiveRegion('all');
    setQuery('');
    setDisplayLimit(24);

    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
  };

  // Active categories list
  const activeCategories = useMemo(() => {
    const base = mode === 'world' ? WORLD_CATEGORIES : CRYPTO_CATEGORIES;
    const order = mode === 'world' ? dashboardSettings.worldCategories : dashboardSettings.cryptoCategories;
    const hidden = new Set(mode === 'world' ? dashboardSettings.worldHidden : dashboardSettings.cryptoHidden);

    const sorted = [...base].sort((a, b) => {
      if (a.id === 'all') return -1;
      if (b.id === 'all') return 1;
      const idxA = order.indexOf(a.id);
      const idxB = order.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

    return sorted.filter(c => c.id === 'all' || !hidden.has(c.id));
  }, [mode, dashboardSettings]);

  useEffect(() => {
    const hidden = new Set(mode === 'world' ? dashboardSettings.worldHidden : dashboardSettings.cryptoHidden);
    if (filter !== 'all' && filter !== 'saved' && filter !== 'history' && filter !== 'new' && filter !== 'catchup' && hidden.has(filter)) {
      setFilter('all');
    }
  }, [mode, dashboardSettings, filter]);

  // Strict topic-isolated articles for current mode + Strict Crypto Gate + Publisher Mute Filter + Diversity Interleaving
  const editionBase = useMemo(() => {
    const modeScoped = articles.filter(a => {
      if (a.mode && a.mode !== mode) return false;
      if (mutedSourcesSet.has(a.src.toLowerCase())) return false;
      if (mode === 'crypto' && !isCryptoRelevantArticle(a.title, a.snippet, a.fullText)) return false;
      return true;
    });
    return interleaveArticlesByDiversity(modeScoped, dashboardSettings.pinnedSources || [], rotationSeed);
  }, [articles, mode, mutedSourcesSet, dashboardSettings.pinnedSources, rotationSeed]);

  const currentModeArticles=useMemo(()=>tech?editionBase.filter(isTech):editionBase,[tech,editionBase]);
  // Multi-Source Story Clustering Map (scoped strictly to current mode)
  const [archiveReady,setArchiveReady]=useState(true);
  const historyPool=useMemo(()=>mergeArchive(mode,editionBase,readArchive(mode)),[mode,editionBase]);
  const editionHistory=useMemo(()=>historyPool.filter(a=>(!tech||isTech(a))&&!mutedSourcesSet.has(a.src.toLowerCase())),[historyPool,mutedSourcesSet,tech]);
  useEffect(()=>{
    if(!historyPool.length || syncing) return;
    const timer=setTimeout(()=>setArchiveReady(storeArchive(mode,historyPool)),500);
    return ()=>clearTimeout(timer);
  },[historyPool,mode,syncing]);
  const watch = useStoryWatch(mode,currentModeArticles,readerArticle);
  const articleClusters = useMemo(() => computeArticleClusters(currentModeArticles), [currentModeArticles]);

  // Feature 1: Live "Trending Right Now" Spiking Topics (shown in the top Trending dropdown menu)
  const trendingTopics = useMemo(
    () => extractTrendingTopics(currentModeArticles, mode, 7),
    [currentModeArticles, mode]
  );

  // World News Regional Desk, Global Blindspot Counts & Feature 5: Hottest Breaking Region Detector
  const { regionCounts, regionRecentCounts, hottestRegionId } = useMemo(() => {
    if (mode !== 'world') {
      return {
        regionCounts: {} as Record<string, number>,
        regionRecentCounts: {} as Record<string, number>,
        hottestRegionId: null as WorldRegionId | null,
      };
    }
    const counts: Record<string, number> = { all: currentModeArticles.length };
    const recentCounts: Record<string, number> = {};
    const twoHoursAgo = Date.now() - 2 * 3600 * 1000;
    const recentPool = currentModeArticles.filter((a, i) => a.date.getTime() >= twoHoursAgo || i < 45);

    let bestRegion: WorldRegionId | null = null;
    let bestRecentScore = 0;

    for (const reg of WORLD_REGIONS) {
      if (reg.id === 'all') continue;
      if (reg.id === 'blindspot') {
        counts.blindspot = currentModeArticles.filter(a =>
          isGlobalBlindspot(a, articleClusters.get(a.id) || EMPTY_RELATED)
        ).length;
      } else {
        counts[reg.id] = currentModeArticles.filter(a => {
          const regs = a.regions && a.regions.length > 0
            ? a.regions
            : detectArticleRegions(a.title, a.snippet, a.src);
          return regs.includes(reg.id);
        }).length;

        const rCount = recentPool.filter(a => {
          const regs = a.regions && a.regions.length > 0
            ? a.regions
            : detectArticleRegions(a.title, a.snippet, a.src);
          return regs.includes(reg.id);
        }).length;
        recentCounts[reg.id] = rCount;

        if (reg.id !== 'global-wires' && rCount > bestRecentScore && rCount >= 3) {
          bestRecentScore = rCount;
          bestRegion = reg.id;
        }
      }
    }
    return {
      regionCounts: counts,
      regionRecentCounts: recentCounts,
      hottestRegionId: bestRegion,
    };
  }, [mode, currentModeArticles, articleClusters]);

  // Count of new stories since last visit (scoped to current mode)
  const newArticlesCount = useMemo(() => {
    return currentModeArticles.filter(a => a.date.getTime() > lastVisitTime).length;
  }, [currentModeArticles, lastVisitTime]);

  // Feature 1: "Catch Me Up" Digest (New Dispatches & Major Multi-Source Developing Stories Since Last Visit)
  const catchUpDigest = useMemo(() => {
    if (currentModeArticles.length === 0) {
      return { newCount: 0, developingIds: new Set<string>(), developingCount: 0, elapsedLabel: '2h ago' };
    }
    const now = Date.now();
    const diffMins = Math.max(15, Math.round((now - lastVisitTime) / 60000));
    const elapsedLabel =
      diffMins >= 120
        ? `${Math.round(diffMins / 60)}h ago`
        : `${diffMins}m ago`;

    const windowArticles =
      newArticlesCount >= 4
        ? currentModeArticles.filter(a => a.date.getTime() > lastVisitTime)
        : currentModeArticles.slice(0, Math.min(28, currentModeArticles.length));

    const scoredDeveloping = windowArticles
      .map(a => {
        const relCount = articleClusters.get(a.id)?.length || 0;
        const sig = analyzeSignalQuality(a);
        return { article: a, relCount, score: relCount * 15 + (sig.isHardSignal ? 10 : 0) };
      })
      .filter(item => item.relCount >= 1 || item.score >= 10)
      .sort((a, b) => b.score - a.score || b.article.date.getTime() - a.article.date.getTime());

    const topDeveloping =
      scoredDeveloping.length >= 2
        ? scoredDeveloping.slice(0, 8).map(item => item.article)
        : windowArticles.slice(0, 6);

    return {
      newCount: windowArticles.length,
      developingIds: new Set(topDeveloping.map(a => a.id)),
      developingCount: topDeveloping.length,
      elapsedLabel,
    };
  }, [currentModeArticles, lastVisitTime, newArticlesCount, articleClusters]);

  // Feature 2A: Resolve Incoming Shareable Deep-Link (?mode=...&story=...&q=...) into Terminal Reader Drawer
  useEffect(() => {
    const pending = pendingDeepLinkRef.current;
    if (!pending) return;
    const source = publisherLink(new URLSearchParams(window.location.search).get('source'));
    const pool = [...currentModeArticles, ...modeSavedArticles, ...modeReadHistory, ...watch.archive, ...editionHistory];
    const matched = source ? pool.find(a => publisherLink(a.link) === source)
      : pool.find(a => pending.story ? a.id === pending.story :
        a.title.toLowerCase() === pending.q.trim().toLowerCase());
    if (!matched) {
      if (!syncing) setMissingStory(source);
      return;
    }
    pendingDeepLinkRef.current = null;
    setMissingStory(null);
    setReaderArticle(matched);
  }, [currentModeArticles, modeSavedArticles, modeReadHistory, watch.archive, editionHistory, mode, syncing]);

  // Make the address bar shareable even when navigating between reports.
  useEffect(() => {
    updatePageMeta(mode,readerArticle,tech,hub);
    if (!readerArticle) return;
    const url=shareStory(window.location.href,mode,readerArticle.id,readerArticle.title,readerArticle.link)+(storyPage?'&page=story':'');
    window.history.replaceState({}, '', url);
    return () => {
      updatePageMeta(mode,null);
      if(window.location.href===url) window.history.replaceState({}, '', hubPath(window.location.origin+window.location.pathname+'?mode='+mode+(tech?'&edition=tech':''),hub));
    };
  },[readerArticle,mode,storyPage,tech,hub]);

  // Feature 5: Nearest Macro Catalyst (live 1s tick isolated in CatalystCountdownPill)
  const nearestCatalyst = useMemo(() => {
    const list = getUpcomingCatalysts();
    return list[0] || null;
  }, []);

  // Feature 3: Live Breaking News Speedometer (Wire Velocity Index, recalculated when feed updates)
  const wireVelocity = useMemo(() => {
    const nowMs = Date.now();
    const oneHourAgo = nowMs - 3600 * 1000;
    const countRecent = currentModeArticles.filter(a => a.date.getTime() >= oneHourAgo).length;

    let count = countRecent;
    if (count === 0 && currentModeArticles.length >= 5) {
      const sample = currentModeArticles.slice(0, 10);
      const newestTime = sample[0]?.date.getTime() || nowMs;
      const oldestTime = sample[sample.length - 1]?.date.getTime() || (nowMs - 3600 * 1000);
      const spanHours = Math.max(0.5, (newestTime - oldestTime) / (3600 * 1000));
      count = Math.max(4, Math.round(sample.length / spanHours));
    } else if (count === 0) {
      count = 6;
    }

    let status: 'SURGE' | 'HIGH' | 'STEADY' = 'STEADY';
    if (count >= 18) status = 'SURGE';
    else if (count >= 8) status = 'HIGH';

    return { count, status };
  }, [currentModeArticles]);

  // 60-Second Morning Brief Stories (scoped to current mode)
  const morningBriefStories = useMemo(() => {
    if (currentModeArticles.length === 0) return [];
    const now = Date.now();
    const scored = currentModeArticles.slice(0, 80).map(a => {
      const relatedCount = articleClusters.get(a.id)?.length || 0;
      const hoursOld = Math.max(0, (now - a.date.getTime()) / (3600 * 1000));
      const recencyScore = Math.max(0, 24 - hoursOld);
      const score = relatedCount * 10 + recencyScore;
      return { article: a, related: articleClusters.get(a.id) || [], score };
    });
    scored.sort((x, y) => y.score - x.score);

    const picked: { article: Article; related: Article[] }[] = [];
    const usedIds = new Set<string>();
    const usedPubRoots = new Set<string>();

    for (const item of scored) {
      if (usedIds.has(item.article.id)) continue;
      const clusterOverlap = item.related.some(r => usedIds.has(r.id));
      if (clusterOverlap) continue;
      const pubRoot = getPublisherRoot(item.article.src);
      if (usedPubRoots.has(pubRoot) && picked.length < 4 && scored.length > 10) continue;

      usedIds.add(item.article.id);
      item.related.forEach(r => usedIds.add(r.id));
      usedPubRoots.add(pubRoot);
      picked.push({ article: item.article, related: item.related });
      if (picked.length >= 5) break;
    }

    return picked;
  }, [currentModeArticles, articleClusters]);

  // Radar match count & per-term counts (scoped strictly to current mode)
  const radarMatchCount = useMemo(() => {
    if (radarTerms.length === 0) return 0;
    return currentModeArticles.filter(a => matchesAnyRadarTerm(a, radarTerms)).length;
  }, [currentModeArticles, radarTerms]);

  const radarPerTermCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const term of radarTerms) {
      map[term] = currentModeArticles.filter(a => matchesSingleRadarTerm(a, term)).length;
    }
    return map;
  }, [currentModeArticles, radarTerms]);

  // Category counts (scoped strictly to current mode)
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: currentModeArticles.length };
    const base = mode === 'world' ? WORLD_CATEGORIES : CRYPTO_CATEGORIES;
    base.forEach(cat => {
      if (cat.id === 'all') return;
      counts[cat.id] = currentModeArticles.filter(a => 
        a.matchedCategories.includes(cat.id) || a.primaryCat === cat.id
      ).length;
    });
    return counts;
  }, [currentModeArticles, mode]);

  // Filtered articles (strictly topic-isolated + World Region / Global Blindspot + My Radar + Signal Only + Techmeme-Style Story Deduplication + Read History)
  const { filtered, hiddenFluffCount, hiddenDuplicateCount, effectiveClusters } = useMemo(() => {
    const baseList =
      filter === 'saved'
        ? modeSavedArticles.filter(article => savedScope === 'all'
          || (savedScope === 'unread' ? !savedIsRead(article.id) : `collection:${savedMemberships[article.id] || ''}` === savedScope))
        : filter === 'history'
          ? modeReadHistory
          : currentModeArticles;
    const q = query.trim().toLowerCase();
    const cleanQ = q.replace(/^\$/, '').trim();
    const matchedAssetDef = cleanQ
      ? ASSET_DEFINITIONS.find(
          d =>
            d.symbol.toLowerCase() === cleanQ ||
            d.id.toLowerCase() === cleanQ ||
            d.name.toLowerCase() === cleanQ
        )
      : undefined;

    const preSignal = baseList.filter(a => {
      if ((filter === 'saved' || filter === 'history') && a.mode && a.mode !== mode) {
        return false;
      }

      // World News Regional Desk & Global Blindspot filter
      if (mode === 'world' && activeRegion !== 'all' && filter !== 'saved' && filter !== 'history' && filter !== 'radar') {
        if (activeRegion === 'blindspot') {
          const related = articleClusters.get(a.id) || EMPTY_RELATED;
          if (!isGlobalBlindspot(a, related)) return false;
        } else {
          const regs = a.regions && a.regions.length > 0
            ? a.regions
            : detectArticleRegions(a.title, a.snippet, a.src);
          if (!regs.includes(activeRegion)) return false;
        }
      }

      const matchCat =
        filter === 'all' ||
        filter === 'saved' ||
        filter === 'history' ||
        (filter === 'radar'
          ? matchesAnyRadarTerm(a, radarTerms)
          : filter === 'catchup'
            ? catchUpDigest.developingIds.has(a.id)
            : filter === 'new'
              ? a.date.getTime() > lastVisitTime
              : (a.matchedCategories.includes(filter) || a.primaryCat === filter));
      if (!matchCat) return false;
      if (!q) return true;

      const textMatch =
        a.title.toLowerCase().includes(q) ||
        a.src.toLowerCase().includes(q) ||
        Boolean(a.snippet && a.snippet.toLowerCase().includes(q)) ||
        Boolean(a.fullText && a.fullText.toLowerCase().includes(q));
      const assetMatch = matchedAssetDef
        ? matchedAssetDef.regex.test(`${a.title} ${a.snippet || ''}`)
        : false;
      return textMatch || assetMatch;
    });

    let fluffCount = 0;
    const signalResult = preSignal.filter(a => {
      if (filter === 'saved') return true; // feed preferences never hide an explicit bookmark
      const analysis = analyzeSignalQuality(a);
      if (analysis.isClickbait) {
        fluffCount += 1;
        return !signalOnly;
      }
      return true;
    });

    // Feature 3: Techmeme-Style Story Deduplication ("Clustered Feed")
    if (groupDuplicates && filter !== 'saved' && filter !== 'history') {
      const { deduped, hiddenDuplicateCount: dupCount, groupedClusterMap } = deduplicateClusteredArticles(
        signalResult,
        articleClusters
      );
      return {
        filtered: deduped,
        hiddenFluffCount: fluffCount,
        hiddenDuplicateCount: dupCount,
        effectiveClusters: groupedClusterMap,
      };
    }

    return {
      filtered: signalResult,
      hiddenFluffCount: fluffCount,
      hiddenDuplicateCount: 0,
      effectiveClusters: articleClusters,
    };
  }, [currentModeArticles, modeSavedArticles, savedScope, savedIsRead, savedMemberships, modeReadHistory, filter, activeRegion, articleClusters, query, lastVisitTime, mode, radarTerms, signalOnly, groupDuplicates, catchUpDigest.developingIds]);

  // The Saved toolbar's queue matches the selected Unread/collection view.
  const handlePlaySavedQueue = useCallback(() => {
    const queue = filter === 'saved' ? filtered : modeSavedArticles;
    if (!queue.length) return;
    const tracks: AudioTrack[] = queue.slice(0, 15).map((art, i) => ({
      id: art.id,
      title: art.title,
      src: art.src,
      spokenText: `${i === 0 ? 'Starting your saved reading queue. ' : ''}Story ${i + 1}. ${art.title}. Reported by ${art.src}. ${(art.snippet || '').slice(0, 220)}`,
      article: art,
    }));
    audioPlayer.playQueue(tracks, 0, 'SAVED QUEUE');
  }, [modeSavedArticles, filter, filtered, audioPlayer]);

  // Progressive Page Render Limit (Pagination to prevent DOM bloat & paint lag)
  const [displayLimit, setDisplayLimit] = useState(24);

  useEffect(() => {
    setDisplayLimit(24);
    setFocusedIdx(null);
  }, [mode, filter, activeRegion, query, savedScope]);

  const visibleArticles = useMemo(() => {
    return filtered.slice(0, displayLimit);
  }, [filtered, displayLimit]);

  // The newspaper front page owns the unfiltered grid view once the first
  // progressive batch arrives (>= 5 stories), preventing a grid-to-hero layout jump.
  const showFrontPageHero =
    !showHeadlineView &&
    !(loading && articles.length === 0) &&
    viewMode === 'front' &&
    filter === 'all' &&
    activeRegion === 'all' &&
    !query &&
    visibleArticles.length >= FRONT_PAGE_MIN_STORY_COUNT;

  // Feature 9: Sync real cross-user Community Pulse tallies for visible articles
  const visiblePulseKey = useMemo(
    () => visibleArticles.slice(0, 32).map(a => a.id).join(','),
    [visibleArticles]
  );

  useEffect(() => {
    if (!visiblePulseKey) return;
    let cancelled = false;
    const ids = visiblePulseKey.split(',').filter(Boolean);
    fetchPulseBatch(ids).then(counts => {
      if (!cancelled && counts && Object.keys(counts).length > 0) {
        setLivePulseCounts(prev => {
          const next = { ...prev };
          for (const [id, tally] of Object.entries(counts)) {
            if (!inFlightPulseVotesRef.current.has(id)) {
              next[id] = tally;
            }
          }
          return next;
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [visiblePulseKey]);

  const copyTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    if (refreshToastTimerRef.current !== null) window.clearTimeout(refreshToastTimerRef.current);
    if (notifToastTimerRef.current !== null) window.clearTimeout(notifToastTimerRef.current);
  }, []);

  // Feature 2A: Copy Shareable Hatty's News Deep-Link (brings friends directly to Hatty's News with the story drawer open!)
  const handleCopyLink = useCallback(async (id: string, fallbackLink: string) => {
    let shareUrl = fallbackLink;
    if (typeof window !== 'undefined') {
      const targetArt =
        watch.archive.find(a=>a.id===id && a.link===fallbackLink) ||
        articlesRef.current.find(a => a.id === id) ||
        savedArticles.find(a => a.id === id) ||
        readHistory.find(a => a.id === id);
      const artMode = targetArt?.mode || mode;
      shareUrl = shareStory(window.location.href, artMode, id, targetArt?.title || '', targetArt?.link || fallbackLink)+'&page=story';
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        document.body.appendChild(el);
        try {
          el.select();
          if (!document.execCommand('copy')) throw new Error('Copy unavailable');
        } finally { el.remove(); }
      }
    } catch {
      window.prompt('Copy this story link', shareUrl);
      return;
    }
    setCopiedId(id);
    setRefreshToast({
      message: "🔗 Copied Hatty's News story link — ready to share with friends!",
      active: false,
    });
    if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
    refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2500);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 2000);
  }, [mode, savedArticles, readHistory, watch.archive]);

  // Open Perspective Comparator / Story Timeline Modal
  const handleOpenPerspective = useCallback(
    (primary: Article, related: Article[], initialTab: 'compare' | 'timeline' = 'compare') => {
      setPerspectivePrimary(primary);
      setPerspectiveRelated(related);
      setPerspectiveInitialTab(initialTab);
      setPerspectiveModalOpen(true);
    },
    []
  );

  // Automatically record any opened dispatch in Recently Read History
  useEffect(() => {
    if (readerArticle) {
      markArticleAsRead(readerArticle);credit(readerArticle);
    }
  }, [readerArticle, markArticleAsRead, credit]);

  const readerRelated = useMemo(
    () => (readerArticle ? (effectiveClusters.get(readerArticle.id) || articleClusters.get(readerArticle.id) || []) : []),
    [readerArticle, effectiveClusters, articleClusters]
  );

  // Opening an unread story removes it from the queue in the background.
  // Keep the order active when the reader opened so Next still works.
  const savedReaderQueue = useRef<Article[] | null>(null);
  const readerList = savedReaderQueue.current || filtered;
  const readerIndex = useMemo(
    () => (readerArticle ? readerList.findIndex(a => a.id === readerArticle.id) : -1),
    [readerArticle, readerList]
  );

  const handleCloseReader = useCallback(() => {
    savedReaderQueue.current = null;
    setStoryPage(false);
    setReaderArticle(null);
  }, []);

  const handleOpenCatalysts = useCallback(() => {
    setShowCatalysts(true);
  }, []);

  const handleOpenReader = useCallback((article: Article) => {
    savedReaderQueue.current = filter === 'saved' && savedScope === 'unread' && filtered.some(item => item.id === article.id)
      ? filtered : null;
    setReaderArticle(article);
  }, [filter, savedScope, filtered]);

  const handlePrevReader = useCallback(() => {
    if (readerIndex > 0) {
      setReaderArticle(readerList[readerIndex - 1]);
    }
  }, [readerIndex, readerList]);

  const handleNextReader = useCallback(() => {
    if (readerIndex >= 0 && readerIndex < readerList.length - 1) {
      setReaderArticle(readerList[readerIndex + 1]);
    }
  }, [readerIndex, readerList]);

  // Feature 6: Global Power-User Keyboard Navigation
  const kbStateRef = useRef({
    visibleArticles,
    focusedIdx,
    readerArticle,
    snapshotArticle,
    perspectiveModalOpen,
    showShortcutsModal,
    showFearGreed,
    showDoomsday,
    showCatalysts,
    showNotificationModal,
    showDashboardModal,
    showInstallModal,
    mode,
    savedIds,
    toggleSaveArticle,
    handleOpenReader,
    handleMarkCaughtUp,
    handleModeSwitch: (m: AppMode) => {},
    toggleViewMode,
  });
  kbStateRef.current = {
    visibleArticles,
    focusedIdx,
    readerArticle,
    snapshotArticle,
    perspectiveModalOpen,
    showShortcutsModal,
    showFearGreed,
    showDoomsday,
    showCatalysts,
    showNotificationModal,
    showDashboardModal,
    showInstallModal,
    mode,
    savedIds,
    toggleSaveArticle,
    handleOpenReader,
    handleMarkCaughtUp,
    handleModeSwitch,
    toggleViewMode,
  };

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      // The J/K story shortcut must not steal Enter from a real card, link, or disclosure.
      if (e.key === 'Enter' && target?.closest('button, a[href], summary, [role="button"], [role="tab"]')) return;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isInput) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }

      const st = kbStateRef.current;
      const anyModalOpen =
        Boolean(st.snapshotArticle) ||
        st.perspectiveModalOpen ||
        st.showShortcutsModal ||
        st.showFearGreed ||
        st.showDoomsday ||
        st.showCatalysts ||
        st.showNotificationModal ||
        st.showDashboardModal ||
        st.showInstallModal;

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcutsModal(prev => !prev);
        return;
      }

      if (anyModalOpen) return;

      if (e.key === '/') {
        e.preventDefault();
        const searchEl = document.getElementById('terminal-search-input') as HTMLInputElement | null;
        if (searchEl) {
          searchEl.focus();
          searchEl.select();
        }
        return;
      }

      const keyLower = e.key.toLowerCase();

      // When Reader Drawer is open, support S (save), L (listen), P (snapshot)
      if (st.readerArticle) {
        if (keyLower === 's') {
          e.preventDefault();
          const willSave = !st.savedIds.has(st.readerArticle.id);
          st.toggleSaveArticle(st.readerArticle);
          setRefreshToast({
            message: willSave ? '★ Dispatch saved to Read-Later Queue' : 'Removed from Saved Queue',
            active: false,
          });
          if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
          refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2200);
        } else if (keyLower === 'l') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('hattys-toggle-reader-speech'));
        } else if (keyLower === 'p') {
          e.preventDefault();
          setSnapshotArticle(st.readerArticle);
        }
        return;
      }

      if (keyLower === 'j') {
        e.preventDefault();
        const maxIdx = st.visibleArticles.length - 1;
        if (maxIdx < 0) return;
        const nextIdx = st.focusedIdx === null ? 0 : Math.min(maxIdx, st.focusedIdx + 1);
        setFocusedIdx(nextIdx);
        requestAnimationFrame(() => {
          const el = document.querySelector(`[data-article-idx="${nextIdx}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      } else if (keyLower === 'k') {
        e.preventDefault();
        const maxIdx = st.visibleArticles.length - 1;
        if (maxIdx < 0) return;
        const prevIdx = st.focusedIdx === null ? 0 : Math.max(0, st.focusedIdx - 1);
        setFocusedIdx(prevIdx);
        requestAnimationFrame(() => {
          const el = document.querySelector(`[data-article-idx="${prevIdx}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      } else if (e.key === 'Enter' || keyLower === 'o') {
        if (st.focusedIdx !== null && st.visibleArticles[st.focusedIdx]) {
          e.preventDefault();
          st.handleOpenReader(st.visibleArticles[st.focusedIdx]);
        }
      } else if (keyLower === 's') {
        const targetArt = st.focusedIdx !== null ? st.visibleArticles[st.focusedIdx] : st.visibleArticles[0];
        if (targetArt) {
          e.preventDefault();
          const willSave = !st.savedIds.has(targetArt.id);
          st.toggleSaveArticle(targetArt);
          setRefreshToast({
            message: willSave ? '★ Dispatch saved to Read-Later Queue' : 'Removed from Saved Queue',
            active: false,
          });
          if (refreshToastTimerRef.current) window.clearTimeout(refreshToastTimerRef.current);
          refreshToastTimerRef.current = window.setTimeout(() => setRefreshToast(null), 2200);
        }
      } else if (keyLower === 'l') {
        const targetArt = st.focusedIdx !== null ? st.visibleArticles[st.focusedIdx] : st.visibleArticles[0];
        if (targetArt) {
          e.preventDefault();
          st.handleOpenReader(targetArt);
          window.setTimeout(() => {
            window.dispatchEvent(new CustomEvent('hattys-toggle-reader-speech'));
          }, 260);
        }
      } else if (keyLower === 'p') {
        const targetArt = st.focusedIdx !== null ? st.visibleArticles[st.focusedIdx] : st.visibleArticles[0];
        if (targetArt) {
          e.preventDefault();
          setSnapshotArticle(targetArt);
        }
      } else if (keyLower === 'c') {
        e.preventDefault();
        st.handleMarkCaughtUp();
      } else if (keyLower === 'm') {
        e.preventDefault();
        st.handleModeSwitch(st.mode === 'crypto' ? 'world' : 'crypto');
      } else if (keyLower === 'w') {
        e.preventDefault();
        st.toggleViewMode();
      } else if (e.key === 'Escape' && st.focusedIdx !== null) {
        setFocusedIdx(null);
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const morningBriefPanel = (
    <MorningBrief
      showBrief={showFrontPageHero ? showFullBrief : showBrief}
      morningBriefStories={morningBriefStories}
      mode={mode}
      isDark={isDark}
      filter={filter}
      query={query}
      savedIds={savedIds}
      audioPlayer={audioPlayer}
      dailyCallStats={dailyCallStats}
      dailyCallCrowd={dailyCallCrowd}
      dailyStreak={dailyStreak}
      catchUpDigest={catchUpDigest}
      newArticlesCount={newArticlesCount}
      callAssetQuote={marketQuotes[mode === 'world' ? 'SPY' : 'BTC']}
      isCallAssetLive={Date.now() - quoteTimes.current[mode === 'world' ? 'SPY' : 'BTC'] < 180000}
      onSubmitDailyCall={handleSubmitDailyCall}
      onToggleCatchUp={() => {
        setCatchUpDismissed(false);
        setFilter(prev => (prev === 'catchup' ? 'all' : 'catchup'));
      }}
      onMarkCaughtUp={handleMarkCaughtUp}
      onToggleBrief={showFrontPageHero ? () => setShowFullBrief(false) : toggleBrief}
      onToggleSave={toggleSaveArticle}
      onOpenPerspective={handleOpenPerspective}
      onOpenArticle={handleOpenReader}
    />
  );

  return (
    <div className="min-h-screen text-[var(--ink)]">
      <a className="skip-news" href="#main-feed">Skip to headlines</a>
      {/* Sentiment & Threat Modals (Lazy-Loaded On Demand) */}
      <Suspense fallback={null}>
        {showFearGreed && (
          <FearGreedModal
            isOpen={showFearGreed}
            onClose={() => setShowFearGreed(false)}
            fearGreed={fearGreed}
            isDark={isDark}
          />
        )}

        {showDoomsday && (
          <DoomsdayModal 
            isOpen={showDoomsday} 
            onClose={() => setShowDoomsday(false)} 
            isDark={isDark} 
          />
        )}

        {showCatalysts && (
          <CatalystCalendarModal
            isOpen={showCatalysts}
            onClose={() => setShowCatalysts(false)}
            activeMode={mode}
          />
        )}

        {showNotificationModal && (
          <NotificationModal schedule={<AlertSchedule {...settings}/>}
            isOpen={showNotificationModal}
            onClose={() => setShowNotificationModal(false)}
            isEnabled={notificationsEnabled}
            permission={notificationPermission}
            onToggle={toggleNotifications}
            onTest={handleTestNotification}
            mode={mode}
            radarOnlyAlerts={radarOnlyAlerts}
            onToggleRadarOnlyAlerts={toggleRadarOnlyAlerts}
            radarTerms={radarTerms}
            onAddRadarTerm={handleAddRadarTerm}
            onRemoveRadarTerm={handleRemoveRadarTerm}
          />
        )}

        {showDashboardModal && (
          <DashboardSettingsModal
            isOpen={showDashboardModal}
            onClose={() => setShowDashboardModal(false)}
            mode={mode}
            settings={dashboardSettings}
            onUpdateSettings={updateDashboardSettings}
            categoryCounts={categoryCounts}
            voices={audioPlayer.voices}
            selectedVoiceUri={audioPlayer.selectedVoiceUri}
            onChangeVoiceUri={audioPlayer.setVoiceUri}
          />
        )}

        {showInstallModal && (
          <PwaInstallModal
            isOpen={showInstallModal}
            onClose={() => setShowInstallModal(false)}
            isIOS={isIOS}
            deferredPrompt={deferredPrompt}
            onInstalled={() => setIsInstalled(true)}
          />
        )}

        {/* Feature 5: Terminal Snapshot Share Card Generator Modal (isolated Suspense so opening from Reader Drawer never suspends/re-animates the drawer) */}
        <Suspense fallback={null}>
          {Boolean(snapshotArticle) && (
            <ShareSnapshotModal
              isOpen={Boolean(snapshotArticle)}
              article={snapshotArticle}
              mode={mode}
              marketQuotes={marketQuotes}
              userVote={snapshotArticle ? pulseVotes[snapshotArticle.id] || null : null}
              liveCrowd={snapshotArticle ? livePulseCounts[snapshotArticle.id] || null : null}
              relatedCount={
                snapshotArticle
                  ? ((effectiveClusters.get(snapshotArticle.id) || articleClusters.get(snapshotArticle.id))?.length || 0)
                  : 0
              }
              onClose={() => setSnapshotArticle(null)}
            />
          )}
        </Suspense>

        {/* Feature 6: Keyboard Shortcuts Cheat Sheet Modal */}
        <Suspense fallback={null}>
          {showShortcutsModal && (
            <KeyboardShortcutsModal
              isOpen={showShortcutsModal}
              mode={mode}
              onClose={() => setShowShortcutsModal(false)}
            />
          )}
        </Suspense>

        {/* In-App Slide-Over Terminal Reader Drawer (own Suspense boundary) */}
        <Suspense fallback={null}>
          {(hasOpenedReader || Boolean(readerArticle)) && (
            <ArticleReaderDrawer storyPage={storyPage}
              article={readerArticle}
              isFollowing={watch.threads.some(f=>f.root.link===readerArticle?.link)}
              onFollow={watch.toggle}
              followLimit={watch.atLimit}
              followTemporary={watch.temporary}
              relatedArticles={readerRelated}
              allModeArticles={editionHistory}
              mode={mode}
              isDark={isDark}
              isSaved={readerArticle ? savedIds.has(readerArticle.id) : false}
              copiedId={copiedId}
              marketQuotes={marketQuotes}
              articleIndex={readerIndex}
              totalCount={readerList.length}
              userVote={readerArticle ? pulseVotes[readerArticle.id] || null : null}
              liveCrowd={readerArticle ? livePulseCounts[readerArticle.id] || null : null}
              hasTopOverlay={Boolean(snapshotArticle) || perspectiveModalOpen || showShortcutsModal}
              audioPlayer={audioPlayer}
              onVotePulse={handleVotePulse}
              onOpenSnapshot={handleOpenSnapshot}
              onClose={handleCloseReader}
              onPrevArticle={handlePrevReader}
              onNextArticle={handleNextReader}
              onSelectArticle={handleOpenReader}
              onToggleSave={toggleSaveArticle}
              onCopyLink={handleCopyLink}
              onOpenPerspective={handleOpenPerspective}
              onFilterBySymbol={setQuery}
            />
          )}
        </Suspense>

        {/* Perspective Comparator & Developing Story Timeline Modal (own Suspense boundary) */}
        <Suspense fallback={null}>
          {perspectiveModalOpen && (
            <PerspectiveModal
              isOpen={perspectiveModalOpen}
              onClose={() => setPerspectiveModalOpen(false)}
              primaryArticle={perspectivePrimary}
              relatedArticles={perspectiveRelated}
              allModeArticles={editionHistory}
              initialTab={perspectiveInitialTab}
              onSelectArticle={handleOpenReader}
              mode={mode}
              isDark={isDark}
            />
          )}
        </Suspense>
      </Suspense>

      {/* Unified Sticky Header & Live Ticker Bar */}
      <div 
        id="sticky-top-bar" 
        className={`sticky top-0 ${showToolsMenu ? 'z-[110]' : 'z-80'} bg-[var(--surface-solid)] border-b border-[var(--border)] shadow-md`}
      >
        <Header
          mode={mode}
          query={query}
          loading={loading}
          isDark={isDark}
          isInstalled={isInstalled}
          notificationsEnabled={notificationsEnabled}
          fearGreed={fearGreed}
          onSetQuery={setQuery}
          onSetFilter={handleSetFilter}
          onResetRegion={() => setActiveRegion('all')}
          tech={tech} onModeSwitch={handleModeSwitch}
          onToggleDark={() => setIsDark(!isDark)}
          onManualRefresh={handleManualRefresh}
          onInstallClick={() => setShowInstallModal(true)}
          onOpenFearGreed={() => setShowFearGreed(true)}
          onOpenDoomsday={() => setShowDoomsday(true)}
          onOpenCatalysts={() => setShowCatalysts(true)}
          onOpenDashboard={() => setShowDashboardModal(true)}
          onOpenNotifications={() => setShowNotificationModal(true)}
          menuOpen={showToolsMenu}
          onMenuOpenChange={(open) => {
            setShowToolsMenu(open);
            if (open) setToolsMenuOrigin('header');
          }}
        />

        {/* Dedicated Top Ticker Strip (Stays Stuck with Header on Scroll — Clickable Pills Filter Feed!) */}
        <div hidden={!showMarkets || showHeadlineView} id="top-sub-bar" className="relative z-10 py-1 px-3 sm:px-4 bg-[var(--bg2)] border-b border-[var(--border)]">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 overflow-hidden">
              <div className={mode === 'crypto' ? 'block' : 'hidden'}>
                <LiveTicker
                  activeQuery={query}
                  articles={currentModeArticles}
                  onSelectSymbol={handleTickerSelectSymbol}
                  onOpenArticle={handleOpenReader}
                  onBatchPriceTick={handleBatchPriceTick}
                />
              </div>
              {mode === 'world' && (
                <CommoditiesTicker
                  marketQuotes={marketQuotes}
                  activeQuery={query}
                  articles={currentModeArticles}
                  onSelectSymbol={handleTickerSelectSymbol}
                  onOpenArticle={handleOpenReader}
                />
              )}
            </div>

            {/* Feature 5: Compact Macro Catalyst Countdown Pill (Crypto + World - isolated 1s timer) */}
            {nearestCatalyst && !showHeadlineView && (
              <CatalystCountdownPill
                catalyst={nearestCatalyst}
                mode={mode}
                onOpenCatalysts={handleOpenCatalysts}
              />
            )}
          </div>
        </div>
      </div>

      {/* Main Stream Area */}
      <main tabIndex={-1} inert={storyPage && !!readerArticle} id="main-feed" data-headline-mode={showHeadlineView || undefined} className="max-w-[1440px] mx-auto my-4 sm:my-6 px-3 sm:px-4">
        <AlertBanner alerts={alerts}/>
        {missingStory !== null && (
          <div className="mb-3 flex flex-wrap gap-3 items-center p-3 rounded-xl border border-[var(--border)] text-sm" role="status">
            <div className="shared-context">
              <small>Shared headline · outside the current feed</small>
              <h2>{initialUrlParams.q.slice(0,300) || 'This story has left the news feed'}</h2>
              <p>The headline comes from the shared link. Check the original publication for the full report.</p>
            </div>
            {missingStory && <a className="underline" href={missingStory} target="_blank" rel="noopener noreferrer">Open {new URL(missingStory).hostname}</a>}
            <button type="button" className="underline" onClick={() => {
              pendingDeepLinkRef.current = null;
              setMissingStory(null);
              window.history.replaceState({}, '', window.location.pathname + '?mode=' + mode);
            }}>Dismiss</button>
          </div>
        )}
        <div className="edition-head">
          <div className="edition-heading">
            <div className="edition-date">{new Date().toLocaleDateString('en-US', {weekday:'long', month:'long', day:'numeric', year:'numeric'})}</div>
            <h2>{query ? 'Search results' : filter === 'saved' ? 'Saved stories' : filter === 'history' ? 'Reading history' : filter === 'radar' ? 'My Desk' : tech?'AI & Technology':mode === 'world' ? 'World news' : 'Crypto news'}</h2>
          </div>
          {headlineAvailable && (
            <button type="button" className="press-tools headline-toggle" aria-pressed={showHeadlineView}
              onKeyDown={event => { if (event.key === 'Enter') event.stopPropagation(); }}
              onClick={() => chooseHeadlineMode(!headlineMode)}>Headline mode</button>
          )}
          <div className="edition-quick">
            <SavedStoriesShortcut saved={modeSavedArticles.length} openSaved={()=>{setQuery('');handleSetFilter('saved')}}/>
            <button className="press-tools" type="button" aria-controls="press-controls" aria-expanded={showTools} aria-label="Topics & layout"
              onClick={()=>setShowTools(!showTools)}><span className="edition-tools-label">Topics &amp; layout</span><span className="edition-tools-short" aria-hidden="true">Topics</span> <span aria-hidden="true">{showTools?'-':'+'}</span></button>
          </div>
          <SourceHealth entries={sourceHealth} loading={syncing} retry={handleManualRefresh}
            coverage={new Set(currentModeArticles.map(article => article.src))}/>
        </div>
        <div id="press-controls" hidden={!showTools}>
          <div className="edition-health edition-more-tools">
            {mode==='crypto'&&<button type="button" className="press-tools" aria-expanded={portfolio} aria-controls="my-portfolio" onClick={()=>setPortfolio(!portfolio)}>Portfolio</button>}
            <StoryWatch watch={watch} articles={currentModeArticles} onRead={handleOpenReader} onCompare={handleOpenPerspective}/>
            <ReaderGoals goals={goals} temporary={temporary}/>
          </div>
          {mode==='crypto'&&<div id="my-portfolio">{portfolio&&<Suspense fallback={<p>Loading portfolio…</p>}><Portfolio/></Suspense>}</div>}
          <div className="edition-actions">
            <button className="edition-toggle" type="button" aria-pressed={showMarkets} aria-controls="top-sub-bar"
              title={showHeadlineView ? 'Headline mode temporarily hides the market ticker' : undefined}
              disabled={showHeadlineView} onClick={() => {
              setShowMarkets(!showMarkets);
              try { localStorage.setItem('hattys_hide_ticker', showMarkets ? '1' : '0'); } catch {}
            }}>{showHeadlineView ? 'Ticker hidden in Headline mode' : showMarkets ? 'Hide ticker' : 'Show ticker'}</button>
            <div className="edition-views" role="group" aria-label="Reading layout">
              {(['front', 'grid', 'wire'] as const).map(layout => (
                <button type="button" key={layout} aria-pressed={!showHeadlineView && layout === viewMode} onClick={() => {
                  chooseLayout(layout);
                  if (layout === 'front') {
                    setQuery(''); setFilter('all'); setActiveRegion('all'); setDisplayLimit(24);
                  }
                }}>{layout === 'front' ? 'Front page' : layout === 'grid' ? 'Grid' : 'Wire'}</button>
              ))}
            </div>
          </div>
        <div className="edition-health feed-summary">
          <button type="button" aria-expanded={showDetails} aria-controls="feed-details" onClick={() => setShowDetails(!showDetails)}>{showDetails ? 'Less detail' : filtered.length + ' stories · Details'}</button>
        </div>

        {/* Navigation Category Filters + World Regional Desk & Trending Dropdown Strip */}
        <RailOrder {...settings}/>
        <FilterTabs
          categories={activeCategories}
          categoryCounts={categoryCounts}
          activeFilter={filter}
          activeRegion={activeRegion}
          regionCounts={regionCounts}
          hottestRegionId={hottestRegionId}
          regionRecentCounts={regionRecentCounts}
          trendingTopics={trendingTopics}
          activeQuery={query}
          radarMatchCount={radarMatchCount}
          radarTermsCount={radarTerms.length}
          savedArticles={modeSavedArticles}
          readHistoryCount={modeReadHistory.length}
          showBrief={!showHeadlineView && (showFrontPageHero ? showFullBrief : showBrief)}
          signalOnly={signalOnly}
          hiddenFluffCount={hiddenFluffCount}
          groupDuplicates={groupDuplicates}
          hiddenDuplicateCount={hiddenDuplicateCount}
          mode={mode}
          onSetFilter={handleSetFilter}
          onSetRegion={setActiveRegion}
          onSelectTrendingTopic={handleTickerSelectSymbol}
          onToggleBrief={showHeadlineView ? () => {
            chooseHeadlineMode(false);
            if (viewMode === 'front' && filter === 'all' && activeRegion === 'all' && !query &&
                visibleArticles.length >= FRONT_PAGE_MIN_STORY_COUNT) {
              setShowFullBrief(true);
            } else if (!showBrief) {
              toggleBrief();
            }
          } : showFrontPageHero ? () => setShowFullBrief(prev => !prev) : toggleBrief}
          onToggleSignalOnly={toggleSignalOnly}
          onToggleGroupDuplicates={toggleGroupDuplicates}
          onPlaySavedQueue={handlePlaySavedQueue}
        />

        </div>
        {refreshToast && <div role="status" className="edition-notice">{refreshToast.message}</div>}
        <div id="hub-start" style={{scrollMarginTop:'180px'}}/>
        {hub&&<Suspense fallback={<p role="status">Loading panel…</p>}>
          <EditionHub view={hub} navigate={navigateHub} articles={currentModeArticles} alerts={alerts} pass={()=>credit('lesson')}
            pinned={dashboardSettings.pinnedSources||[]} pin={handleTogglePinSource} onRead={handleOpenReader}/>
        </Suspense>}
        {!showFrontPageHero&&!hub&&(!showHeadlineView||showTools)&&<div className="desk-tools hub-links">
          {mode==='crypto'&&<button onClick={()=>navigateHub('markets')}>Watchlist</button>}
          <button onClick={()=>navigateHub('sources')}>Sources</button><button onClick={()=>navigateHub('learn')}>Learn With Hatty</button>
        </div>}
        {showFrontPageHero && !hub && (
          <DailyDesk navigate={navigateHub} sentiment={fearGreed} openSentiment={()=>setShowFearGreed(true)} alerts={alerts} key={tech?'tech':mode} mode={mode} history={editionHistory} persistent={archiveReady} calendar={()=>setShowCatalysts(true)}
            progress={{follows:watch.threads,streak:dailyStreak,calls:dailyCallStats,quotes:marketQuotes,timestamps:quoteTimes.current}} articles={currentModeArticles} clusters={articleClusters}
            terms={radarTerms} since={lastVisitTime} add={handleAddRadarTerm} remove={handleRemoveRadarTerm}
            onRead={handleOpenReader} onCompare={handleOpenPerspective} caughtUp={handleMarkCaughtUp}
            allNew={()=>{setFilter('new');setDisplayLimit(24)}}/>
        )}

        {/* Feature 4: Saved Queue vs. Recently Read History Sub-Bar */}
        <AnimatePresence initial={false}>
          {(filter === 'saved' || filter === 'history') && (
            <motion.section
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 14 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap shadow-sm">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetFilter('saved')}
                    className={`px-3 py-1 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                      filter === 'saved'
                        ? 'bg-amber-500 text-black border-amber-400 shadow-sm'
                        : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>SAVED FOR LATER ({modeSavedArticles.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilter('history')}
                    className={`px-3 py-1 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                      filter === 'history'
                        ? 'bg-emerald-500 text-black border-emerald-400 shadow-sm'
                        : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>RECENTLY READ ({modeReadHistory.length})</span>
                  </button>
                </div>

                {filter === 'history' && modeReadHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={clearReadHistory}
                    className="px-2.5 py-1 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-mono text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>CLEAR HISTORY</span>
                  </button>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {filter === 'saved' && <SavedStoryToolbar organization={savedOrganization} scope={savedScope}
          onScope={setSavedScope} allCount={modeSavedArticles.length}
          unreadCount={modeSavedArticles.length - modeSavedReadIds.size} collectionCounts={savedCollectionCounts} />}

        {/* Feature 1 (Decluttered Fold): Only show standalone Catch Me Up banner when Brief is collapsed OR when Catch-Up filter is active */}
        <AnimatePresence initial={false}>
          {!showHeadlineView && !showFrontPageHero && (!showBrief || filter === 'catchup') &&
            !catchUpDismissed &&
            catchUpDigest.newCount > 0 &&
            filter !== 'saved' &&
            filter !== 'history' &&
            filter !== 'radar' &&
            !query && (
              <motion.section
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm ${
                    filter === 'catchup'
                      ? 'bg-emerald-500/15 border-emerald-500/50'
                      : mode === 'world'
                        ? 'bg-blue-500/10 border-blue-500/30'
                        : 'bg-amber-500/10 border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap text-xs font-mono">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-black text-[10px] uppercase tracking-wider shrink-0 ${
                        filter === 'catchup'
                          ? 'bg-emerald-500 text-black'
                          : mode === 'world'
                            ? 'bg-blue-500 text-white'
                            : 'bg-amber-500 text-black'
                      }`}
                    >
                      <Zap className="w-3 h-3 fill-current" />
                      <span>SINCE YOUR LAST VISIT ({catchUpDigest.elapsedLabel})</span>
                    </span>
                    <span className="text-[var(--ink)] font-bold">
                      {catchUpDigest.newCount} New Dispatches • {catchUpDigest.developingCount} Major Developing Stories
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFilter(prev => (prev === 'catchup' ? 'all' : 'catchup'))}
                      className={`px-3 py-1 min-h-10 rounded-lg font-mono text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                        filter === 'catchup'
                          ? 'bg-emerald-500 text-black shadow-sm'
                          : 'bg-[var(--surface-solid)] border border-[var(--border)] hover:border-emerald-400 text-[var(--ink)]'
                      }`}
                      title="Filter feed to the top multi-source developing stories since your last check-in"
                    >
                      <Zap className={`w-3 h-3 fill-current ${filter === 'catchup' ? 'text-black' : 'text-emerald-400'}`} />
                      <span>{filter === 'catchup' ? 'SHOW ALL STORIES' : 'CATCH ME UP (60S)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleMarkCaughtUp();
                        setCatchUpDismissed(true);
                      }}
                      className="px-2.5 py-1 min-h-10 min-w-10 rounded-lg border border-[var(--border)] bg-[var(--surface-solid)] hover:border-emerald-500/50 text-[var(--ink-muted)] hover:text-emerald-400 font-mono text-[10.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      title="Mark all as caught up and sync watermark"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span className="hidden md:inline">MARK CAUGHT UP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (filter === 'catchup') setFilter('all');
                        setCatchUpDismissed(true);
                      }}
                      aria-label="Dismiss Catch Me Up banner"
                      className="p-1 min-h-10 min-w-10 rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      title="Dismiss banner"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.section>
            )}
        </AnimatePresence>

        {/* Feature 6A: Inline Personal "MY DESK" Custom Keyword & Ticker Watchlist Manager */}
        <AnimatePresence initial={false}>
          {filter === 'radar' && (
            <motion.section
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="tap-surface rounded-2xl border border-cyan-500/35 bg-[var(--surface-solid)] p-3.5 sm:p-4 space-y-3 shadow-md overflow-hidden max-w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                    <span className="font-display text-base sm:text-lg tracking-wide text-[var(--ink)] truncate">
                      MY {mode === 'world' ? 'GLOBAL' : 'CRYPTO'} DESK // KEYWORD & TICKER ALERTS
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 font-bold shrink-0">
                      {radarTerms.length}/12 TRACKED
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!notificationsEnabled) {
                          setShowNotificationModal(true);
                        } else {
                          toggleRadarOnlyAlerts();
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border transition-all cursor-pointer shrink-0 ${
                        notificationsEnabled && radarOnlyAlerts
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/45'
                          : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-cyan-400 border-[var(--border)] hover:border-cyan-400/50'
                      }`}
                      title={
                        notificationsEnabled && radarOnlyAlerts
                          ? 'Push alerts are restricted strictly to your My Desk keywords — click to switch back to all breaking alerts'
                          : 'Activate push alerts exclusively for your My Desk keywords'
                      }
                    >
                      <BellRing className="w-3 h-3" />
                      <span>
                        {notificationsEnabled && radarOnlyAlerts
                          ? 'PUSH ALERTS: MY DESK ONLY ✓'
                          : 'ALERT ON MY DESK TOPICS'}
                      </span>
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (radarInput.trim()) handleAddRadarTerm(radarInput);
                    }}
                    className="flex items-center gap-1.5 w-full sm:w-auto min-w-0"
                  >
                    <input
                      type="text"
                      value={radarInput}
                      onChange={(e) => setRadarInput(e.target.value)}
                      placeholder={mode === 'world' ? 'Add keyword or ticker (e.g. Tariffs, AI, SpaceX)...' : 'Add keyword or coin (e.g. Solana, Airdrop, ETF)...'}
                      className="flex-1 min-w-0 sm:w-72 px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] focus:border-cyan-400 text-xs font-mono text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-mono text-xs font-black flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ADD</span>
                    </button>
                  </form>
                </div>

                {/* Active Tracked Terms */}
                {radarTerms.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-mono font-bold text-[var(--ink-muted)] uppercase mr-1">
                      ACTIVE:
                    </span>
                    {radarTerms.map(term => (
                      <span
                        key={term}
                        className="inline-flex items-center gap-0.5 pl-2.5 pr-0.5 py-0 sm:py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-mono text-[11px] font-bold"
                      >
                        <button
                          type="button"
                          onClick={() => handleTickerSelectSymbol(term)}
                          className="inline-flex items-center hover:underline cursor-pointer"
                          title={`Narrow Radar feed strictly to ${term}`}
                        >
                          {term.toUpperCase()} ({radarPerTermCounts[term] ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveRadarTerm(term)}
                          aria-label={`Remove ${term} from My Radar`}
                          className="inline-flex items-center justify-center rounded-md text-cyan-200/70 hover:text-rose-400 hover:bg-white/5 cursor-pointer sm:p-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick-Add Preset Suggestions */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-[var(--border)]/60">
                  <span className="text-[10px] font-mono font-bold text-[var(--ink-muted)] uppercase mr-1">
                    QUICK PIN:
                  </span>
                  {(mode === 'world' ? WORLD_RADAR_SUGGESTIONS : CRYPTO_RADAR_SUGGESTIONS)
                    .filter(s => !radarTerms.some(t => t.toLowerCase() === s.toLowerCase()))
                    .map(suggestion => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => handleAddRadarTerm(suggestion)}
                        className="px-2 py-0.5 rounded-md border border-dashed border-[var(--border)] hover:border-cyan-400 text-[10px] font-mono font-bold text-[var(--ink-muted)] hover:text-cyan-400 transition-colors cursor-pointer"
                      >
                        + {suggestion}
                      </button>
                    ))}
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* 60-Second Morning Brief & 24h Market Call (always opens directly under toolbar when toggled) */}
        {!showHeadlineView && (showFrontPageHero ? showFullBrief : showBrief) && (
          <div id="full-brief" className="scroll-mt-24">
            <Suspense fallback={<p role="status">Loading the full briefing...</p>}>{morningBriefPanel}</Suspense>
          </div>
        )}

        {/* Quiet, Clean Status Utility Bar (Deduplicates Streak & Caught Up when already shown inside open 60s Brief) */}
        {(() => {
          const briefIsVisibleNow =
            (showFrontPageHero ? showFullBrief : showBrief) &&
            morningBriefStories.length > 0 &&
            filter !== 'saved' &&
            filter !== 'history' &&
            filter !== 'radar' &&
            filter !== 'catchup' &&
            !query;

          return (
            <div id="feed-details" hidden={!showDetails} className="flex items-center justify-between text-xs font-mono text-[var(--ink-muted)] mb-3 px-1 flex-wrap gap-2">
              <div className="tap-surface flex items-center gap-2.5 flex-wrap">
                <span>
                  <strong className="text-[var(--ink)]">{filtered.length}</strong>{' '}
                  {filter === 'saved'
                    ? 'Saved'
                    : filter === 'history'
                      ? 'Recently Read'
                      : filter === 'catchup'
                        ? 'Catch-Up Developing'
                        : filter === 'radar'
                          ? 'My Desk'
                          : mode === 'world'
                            ? 'Global'
                            : 'Crypto'}{' '}
                  Dispatches
                </span>

                <span className="opacity-40">•</span>

                <span
                  className={`font-bold ${
                    wireVelocity.status === 'SURGE'
                      ? 'text-red-500'
                      : wireVelocity.status === 'HIGH'
                        ? 'text-emerald-500 dark:text-emerald-400'
                        : ''
                  }`}
                  title={`Wire Velocity: ${wireVelocity.count} dispatches/hr (${wireVelocity.status})`}
                >
                  {wireVelocity.count}/hr
                </span>

                {!briefIsVisibleNow && (
                  <>
                    <span className="opacity-40">•</span>
                    <span
                      className="inline-flex items-center gap-1 text-amber-500 dark:text-amber-400 font-bold"
                      title={`Daily Streak: ${dailyStreak.count}d (Best: ${dailyStreak.bestStreak}d)`}
                    >
                      <Flame className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>{dailyStreak.count}d Streak</span>
                    </span>
                  </>
                )}

                {!briefIsVisibleNow && (
                  newArticlesCount > 0 ? (
                    <>
                      <span className="opacity-40">•</span>
                      <div className="inline-flex items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setFilter(filter === 'new' ? 'all' : 'new')}
                          className={`font-bold h-10 inline-flex items-center transition-colors cursor-pointer ${
                            filter === 'new'
                              ? 'text-emerald-400 underline'
                              : 'text-emerald-500 dark:text-emerald-400 hover:underline'
                          }`}
                          title="Filter feed to unread dispatches since your last check-in"
                        >
                          {newArticlesCount} New
                        </button>
                        <button
                          type="button"
                          onClick={handleMarkCaughtUp}
                          className="px-1.5 py-0.5 min-h-10 min-w-10 rounded border border-[var(--border)] hover:border-emerald-500/50 hover:text-emerald-400 text-[10px] font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          title="Mark all dispatches as Caught Up (Shortcut: C)"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark Caught Up</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="opacity-40">•</span>
                      <span className="inline-flex items-center gap-1 text-emerald-500 dark:text-emerald-400 font-bold text-[11px]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Caught Up</span>
                      </span>
                    </>
                  )
                )}

            {modeReadHistory.length > 0 && (
              <>
                <span className="opacity-40">•</span>
                <button
                  type="button"
                  onClick={() => setFilter(filter === 'history' ? 'all' : 'history')}
                  className={`inline-flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    filter === 'history'
                      ? 'text-emerald-400 underline'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                  title="View your Recently Read article history"
                >
                  <History className="w-3 h-3 text-emerald-400" />
                  <span>{modeReadHistory.length} Read</span>
                </button>
              </>
            )}

            {dailyCallStats.totalResolved > 0 && dailyCallStats.winRatePct !== null && (
              <>
                <span className="opacity-40">•</span>
                <span
                  className="inline-flex items-center gap-1 text-amber-400 font-bold text-[11px]"
                  title={`24h Market Call Record: ${dailyCallStats.wins}W - ${dailyCallStats.losses}L`}
                >
                  <Target className="w-3 h-3" />
                  <span>{dailyCallStats.winRatePct}% Calls</span>
                </span>
              </>
            )}

            {signalOnly && (
              <button
                type="button"
                onClick={toggleSignalOnly}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/35 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[10px] font-bold transition-colors cursor-pointer"
                title="Signal Only filter active — click to show all headlines"
              >
                <Crosshair className="w-3 h-3" />
                <span>Signal ({hiddenFluffCount} hidden)</span>
              </button>
            )}


            {filter !== 'all' && (
              <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${
                mode === 'world' ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' : 'bg-red-500/10 text-red-500 border-red-500/20'
              }`}>
                {filter}
              </span>
            )}
            {(marketMeta.asOf || marketMeta.error) && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                  marketMeta.error || marketMeta.okCount === 0
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                    : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)]'
                }`}
                title={
                  marketMeta.error || marketMeta.okCount === 0
                    ? 'The delayed market feed is unavailable. Earlier quotes may still be visible and should not be read as current; crypto may still stream from Coinbase.'
                    : `Delayed market data · ${marketMeta.okCount} symbols · as of ${new Date(marketMeta.asOf!).toLocaleString()}`
                }
              >
                {marketMeta.error || marketMeta.okCount === 0
                  ? 'MARKET REFRESH UNAVAILABLE'
                  : `DELAYED · ${new Date(marketMeta.asOf!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            )}
            {mode === 'world' && activeRegion !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveRegion('all')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold border cursor-pointer transition-colors ${
                  activeRegion === 'blindspot'
                    ? 'bg-amber-500/15 text-amber-400 border-amber-500/40 hover:bg-amber-500/25'
                    : 'bg-blue-500/15 text-blue-300 border-blue-500/35 hover:bg-blue-500/25'
                }`}
                title="Clear regional filter and return to All Regions"
              >
                {activeRegion === 'blindspot' ? <Eye className="w-3 h-3" /> : null}
                <span>{WORLD_REGIONS.find(r => r.id === activeRegion)?.label || activeRegion}</span>
                <X className="w-2.5 h-2.5 ml-0.5" />
              </button>
            )}
            {(dashboardSettings.pinnedSources?.length > 0 || dashboardSettings.mutedSources?.length > 0) && (
              <button
                type="button"
                onClick={() => setShowDashboardModal(true)}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[var(--border)] hover:border-amber-500/40 text-[10px] font-mono font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                title="Manage pinned and muted news publishers in Customize"
              >
                {dashboardSettings.pinnedSources?.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    <Pin className="w-2.5 h-2.5 fill-amber-400" />
                    <span>{dashboardSettings.pinnedSources.length} Pinned</span>
                  </span>
                )}
                {dashboardSettings.mutedSources?.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-rose-400">
                    <EyeOff className="w-2.5 h-2.5" />
                    <span>{dashboardSettings.mutedSources.length} Muted</span>
                  </span>
                )}
              </button>
            )}
            {query && (
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--surface-solid)] border border-[var(--accent)]/40 text-[var(--ink)] text-[10px] font-bold">
                  <span>&quot;{query}&quot;</span>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search filter"
                    className="text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
                {!radarTerms.some(t => t.toLowerCase() === query.trim().toLowerCase()) && (
                  <button
                    type="button"
                    onClick={() => handleAddRadarTerm(query)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500 hover:text-black text-cyan-400 text-[10px] font-mono font-bold transition-colors cursor-pointer"
                    title={`Pin "${query.trim()}" to your My Radar watchlist`}
                  >
                    <Star className="w-2.5 h-2.5" />
                    <span>+ Pin Radar</span>
                  </button>
                )}
              </div>
            )}
            {filter === 'saved' && filtered.length > 0 && (
              <button
                type="button"
                onClick={handlePlaySavedQueue}
                className="inline-flex items-center gap-1 px-2 py-0.5 min-h-10 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-black text-[10px] font-mono font-bold transition-colors cursor-pointer"
                title="Play saved dispatches in Persistent Audio Mini-Player"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                <span>Play Queue ({filtered.length})</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowShortcutsModal(true)}
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border)] hover:border-[var(--accent)] text-[10px] font-mono font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              title="Open Keyboard Shortcuts Guide (?)"
            >
              <Keyboard className="w-3 h-3 text-[var(--accent)]" />
              <span>[?]</span>
            </button>
          </div>
        </div>
          );
        })()}

        {/* Feature 2: Newspaper front page (lead, latest rail, brief, more stories and section band) */}
        {(() => {
          const headlineLead = showHeadlineView ? visibleArticles[0] : undefined;
          return (
            <>
              {showFrontPageHero && (
                <>
                  <FrontPageHero order={settings.prefs.order}
                    quickVotes={<StoryVoteButtons placement="desktop"
                      pulse={computeStoryPulse(visibleArticles[0], mode, pulseVotes[visibleArticles[0].id] || null, livePulseCounts[visibleArticles[0].id])}
                      onVote={direction => handleVotePulse(visibleArticles[0].id, direction)} />}
                    mobileVotes={<StoryVoteButtons placement="mobile"
                      pulse={computeStoryPulse(visibleArticles[0], mode, pulseVotes[visibleArticles[0].id] || null, livePulseCounts[visibleArticles[0].id])}
                      onVote={direction => handleVotePulse(visibleArticles[0].id, direction)} />}
                    readerPoll={<ReaderPoll key={mode} article={visibleArticles[0]} mode={mode}
                      vote={pulseVotes[visibleArticles[0].id] || null} votes={livePulseCounts[visibleArticles[0].id]}
                      onVote={handleVotePulse} stats={dailyCallStats} crowd={dailyCallCrowd}
                      price={marketQuotes[mode==='world'?'SPY':'BTC']?.formatted}
                      fresh={liveSyncedSymbols.has(mode==='world'?'SPY':'BTC') && Date.now()-quoteTimes.current[mode==='world'?'SPY':'BTC']<180000}
                      predict={handleSubmitDailyCall}/>}
                    leadArticle={visibleArticles[0]}
                    latestArticles={visibleArticles.slice(
                      FRONT_PAGE_LATEST_OFFSET,
                      isDesktop ? FRONT_PAGE_MORE_OFFSET : FRONT_PAGE_BAND_OFFSET
                    )}
                    moreArticles={visibleArticles.slice(FRONT_PAGE_MORE_OFFSET, FRONT_PAGE_BAND_OFFSET)}
                    bandArticles={visibleArticles.slice(FRONT_PAGE_BAND_OFFSET, FRONT_PAGE_STORY_COUNT)}
                    briefStories={morningBriefStories.map(item => item.article)}
                    showBrief={true}
                    showFullBrief={showFullBrief}
                    onToggleFullBrief={() => setShowFullBrief(prev => !prev)}
                    mode={mode}
                    isDesktop={isDesktop}
                    savedIds={savedIds}
                    readIds={readIds}
                    lastVisitTime={lastVisitTime}
                    copiedId={copiedId}
                    focusedIdx={focusedIdx}
                    dashboardSettings={dashboardSettings}
                    marketQuotes={marketQuotes}
                    clusterMap={effectiveClusters}
                    searchQuery={query}
                    audioPlayer={audioPlayer}
                    onOpenArticle={handleOpenReader}
                    onToggleSave={toggleSaveArticle}
                    onCopyLink={handleCopyLink}
                    onOpenPerspective={handleOpenPerspective}
                    onSetQuery={setQuery}
                  />
                </>
              )}

              {headlineLead && (
                <section className="headline-lead" aria-label="Top headline">
                  <ArticleCard
                    article={headlineLead} mode={mode} idx={0} headlineView isDark={isDark}
                    isSaved={savedIds.has(headlineLead.id)} isRead={readIds.has(headlineLead.id)}
                    isNew={headlineLead.date.getTime() > lastVisitTime} isFocused={focusedIdx === 0}
                    isPinnedSource={pinnedSourcesSet.has(headlineLead.src.toLowerCase())}
                    showBlindspotBadge={activeRegion === 'blindspot'}
                    copiedId={copiedId} dashboardSettings={dashboardSettings} marketQuotes={marketQuotes}
                    relatedSources={effectiveClusters.get(headlineLead.id) || EMPTY_RELATED} searchQuery={query}
                    userVote={pulseVotes[headlineLead.id] || null} liveCrowd={livePulseCounts[headlineLead.id] || null}
                    onVotePulse={handleVotePulse} onOpenSnapshot={handleOpenSnapshot}
                    onToggleSave={toggleSaveArticle} onCopyLink={handleCopyLink} onSetQuery={setQuery}
                    onOpenPerspective={handleOpenPerspective} onOpenArticle={handleOpenReader}
                    onTogglePinSource={handleTogglePinSource} onMuteSource={handleMuteSource}
                  />
                </section>
              )}

              {/* Top Sponsored Ad Unit (Affizy Responsive: Desktop = 970x250 Billboard [Zone 1021], Mobile/Tablet = 480x320 [Zone 1007]) */}
              {isDesktop ? (
                <AffizyAdUnit zoneId="1021" bannerSize="970x250" maxWidth="max-w-[1020px]" />
              ) : (
                <AffizyAdUnit zoneId="1007" bannerSize="480x320" maxWidth="max-w-[540px]" />
              )}

              {/* Loading Skeleton state */}
              {loading && articles.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="card h-[360px] skeleton-shimmer">
                      <div className="w-full h-[180px] bg-white/5" />
                      <div className="p-4 space-y-3">
                        <div className="w-24 h-3 bg-white/10 rounded" />
                        <div className="w-full h-4 bg-white/10 rounded" />
                        <div className="w-3/4 h-4 bg-white/10 rounded" />
                        <div className="w-28 h-7 bg-white/10 rounded mt-6" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="text-center p-16 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--surface)] my-8">
                  <ShieldAlert className="w-12 h-12 text-[var(--accent)] mx-auto mb-3 opacity-80" />
                  <h2 className="font-display text-[var(--accent)] text-3xl">
                    {filter === 'saved'
                      ? modeSavedArticles.length === 0
                        ? 'NO SAVED STORIES YET'
                        : query ? 'NO SAVED STORIES MATCH' : savedScope === 'unread' ? 'YOU’RE CAUGHT UP' : savedScope.startsWith('collection:') ? 'THIS COLLECTION IS EMPTY' : 'NO SAVED STORIES MATCH'
                      : filter === 'history'
                        ? modeReadHistory.length === 0
                          ? 'NO RECENTLY READ STORIES YET'
                          : 'NO READ STORIES MATCH'
                        : filter === 'radar'
                          ? radarTerms.length === 0
                            ? 'MY DESK IS EMPTY'
                            : 'NO MY DESK MATCHES'
                          : received === 0 && !articles.length ? 'NEWS FEEDS UNAVAILABLE' : 'NO MATCHING DISPATCHES'}
                  </h2>
                  <p className="text-[var(--ink-muted)] max-w-md mx-auto my-3 text-sm">
                    {filter === 'saved'
                      ? modeSavedArticles.length === 0
                        ? 'Tap the bookmark icon on any dispatch to save it to your personal Read-Later queue.'
                        : query ? 'No saved stories match this search. Clear it to see the current queue.'
                          : savedScope === 'unread' ? 'Open All saved to revisit stories or mark one unread.'
                            : savedScope.startsWith('collection:') ? 'Open All saved, then use Organize on a story to add it to this collection.'
                              : 'No stories are saved in this view.'
                      : filter === 'history'
                        ? modeReadHistory.length === 0
                          ? 'Click any headline to open it in the Terminal Reader Drawer — stories you read will appear here automatically.'
                          : 'No recently read stories match your current search or filters.'
                        : filter === 'radar' && radarTerms.length === 0
                          ? 'Add coins, stocks, or keywords in the My Desk bar above (or click Quick Pin) to build your custom news stream.'
                          : received === 0 && !articles.length ? 'Check your connection or retry above. We’ll also try again automatically.' : 'No reports match your current category, Signal Only filter, or search criteria. Try resetting or widening your filter.'}
                  </p>
                  <div className="flex gap-3 justify-center mt-5 flex-wrap">
                    {signalOnly && (
                      <button
                        onClick={toggleSignalOnly}
                        className="fp cursor-pointer border-emerald-500/40 text-emerald-400"
                      >
                        SHOW ALL STORIES (OFF SIGNAL ONLY)
                      </button>
                    )}
                      <button
                        onClick={() => { setFilter('all'); setActiveRegion('all'); setQuery(''); }}
                        className="rbtn cursor-pointer"
                      >
                        RESET FILTER
                      </button>
                    <button 
                      onClick={() => handleManualRefresh()} 
                      className="fp cursor-pointer"
                    >
                      RE-SYNC FEEDS
                    </button>
                  </div>
                </div>
              ) : !showHeadlineView && viewMode === 'wire' ? (
                <>
                  {/* Feature 2: High-Density Terminal Wire Stream View */}
                  <Suspense
                    fallback={
                      <div className="w-full h-96 rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] skeleton-shimmer mb-8" />
                    }
                  >
                    <TerminalWireView
                      articles={visibleArticles}
                      mode={mode}
                      isDark={isDark}
                      savedIds={savedIds}
                      readIds={filter === 'saved' ? modeSavedReadIds : readIds}
                      renderSavedActions={filter === 'saved' ? renderSavedActions : undefined}
                      copiedId={copiedId}
                      focusedIdx={focusedIdx}
                      pulseVotes={pulseVotes}
                      livePulseCounts={livePulseCounts}
                      articleClusters={effectiveClusters}
                      dashboardSettings={dashboardSettings}
                      marketQuotes={marketQuotes}
                      pinnedSourcesSet={pinnedSourcesSet}
                      showBlindspotBadge={activeRegion === 'blindspot'}
                      onVotePulse={handleVotePulse}
                      onOpenSnapshot={handleOpenSnapshot}
                      onToggleSave={toggleSaveArticle}
                      onCopyLink={handleCopyLink}
                      onOpenPerspective={handleOpenPerspective}
                      onOpenArticle={handleOpenReader}
                      onSetQuery={setQuery}
                      onTogglePinSource={handleTogglePinSource}
                      onMuteSource={handleMuteSource}
                    />
                  </Suspense>

                  {/* Load More Dispatches Button */}
                  {filtered.length > displayLimit && (
                    <div className="flex justify-center my-8">
                      <button
                        onClick={() => setDisplayLimit(prev => prev + 24)}
                        className="rbtn px-8 py-3 text-xs font-mono tracking-wider cursor-pointer shadow-lg hover:shadow-red-500/15 flex items-center gap-2"
                      >
                        <span>LOAD MORE DISPATCHES ({filtered.length - displayLimit} REMAINING)</span>
                        <span className="font-sans text-xs">▼</span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                /* Article Grid */
                <>
                  {(() => {
                    const gridStartOffset = headlineLead ? 1 : showFrontPageHero ? FRONT_PAGE_STORY_COUNT : 0;
                    const gridArticles = visibleArticles.slice(gridStartOffset);
                    const sponsoredCardIndex =
                      gridArticles.length >= 4
                        ? 3
                        : gridArticles.length > 0
                          ? gridArticles.length - 1
                          : -1;

                    return (
                      <div id="grid" ref={matchSponsoredCard} className={showHeadlineView ? 'headline-grid' : `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${dashboardSettings.cardDensity === 'compact' ? 'gap-3.5' : 'gap-5'}`}>
                        {gridArticles.map((a, localIdx) => {
                          const idx = gridStartOffset + localIdx;
                          const isNew = a.date.getTime() > lastVisitTime;
                          const isSaved = savedIds.has(a.id);
                          const relatedSources = effectiveClusters.get(a.id) || EMPTY_RELATED;
                          const isHero = !showHeadlineView && viewMode === 'front' && !showFrontPageHero && idx === 0 && filter === 'all' && !query;

                          const card = (
                              <ArticleCard
                                article={a}
                                mode={mode}
                                idx={idx}
                                isDark={isDark}
                                isSaved={isSaved}
                                isRead={filter === 'saved' ? savedIsRead(a.id) : filter !== 'history' && readIds.has(a.id)}
                                isNew={isNew}
                                isHero={isHero}
                                headlineView={showHeadlineView}
                                isFocused={focusedIdx === idx}
                                isPinnedSource={pinnedSourcesSet.has(a.src.toLowerCase())}
                                showBlindspotBadge={activeRegion === 'blindspot'}
                                copiedId={copiedId}
                                dashboardSettings={dashboardSettings}
                                marketQuotes={marketQuotes}
                                relatedSources={relatedSources}
                                searchQuery={query}
                                userVote={pulseVotes[a.id] || null}
                                liveCrowd={livePulseCounts[a.id] || null}
                                onVotePulse={handleVotePulse}
                                onOpenSnapshot={handleOpenSnapshot}
                                onToggleSave={toggleSaveArticle}
                                onCopyLink={handleCopyLink}
                                onSetQuery={setQuery}
                                onOpenPerspective={handleOpenPerspective}
                                onOpenArticle={handleOpenReader}
                                onTogglePinSource={handleTogglePinSource}
                                onMuteSource={handleMuteSource}
                              />
                          );

                          return (
                            <React.Fragment key={a.id || idx}>
                              {filter === 'saved' ? <div className="saved-story-card">{card}{renderSavedActions(a)}</div> : card}

                              {/* In-Feed Sponsored Unit (Affizy Zone 1015 - 300x250) - Molds natively into 1 card slot without breaking grid */}
                              {localIdx === sponsoredCardIndex && (
                                <SponsoredCard key="sponsored-feed-card" idx={idx} />
                              )}
                            </React.Fragment>
                          );
                        })}

                        {/* Fallback: if Front Page consumed all <= 6 articles, still render Affizy Zone 1015 SponsoredCard */}
                        {gridArticles.length === 0 && (
                          <SponsoredCard key="sponsored-feed-card" idx={0} />
                        )}
                      </div>
                    );
                  })()}

                  {/* Load More Dispatches Button */}
                  {filtered.length > displayLimit && (
                    <div className="flex justify-center my-8">
                      <button
                        onClick={() => setDisplayLimit(prev => prev + 24)}
                        className="rbtn px-8 py-3 text-xs font-mono tracking-wider cursor-pointer shadow-lg hover:shadow-red-500/15 flex items-center gap-2"
                      >
                        <span>LOAD MORE DISPATCHES ({filtered.length - displayLimit} REMAINING)</span>
                        <span className="font-sans text-xs">▼</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          );
        })()}
        <SiteInfo/>
      </main>

      {/* Persistent Morning Commute Audio Mini-Player */}
      <AudioMiniPlayer
        player={audioPlayer}
        mode={mode}
        onOpenArticle={handleOpenReader}
      />

      {/* Floating Back-to-Top Button */}
      <BackToTop show={showBackToTop} hasAudioPlayer={audioPlayer.isActive} />

      {/* Notification Toast */}
      <AnimatePresence>
        {notificationSuccessToast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-md px-4 w-full ${
              audioPlayer.isActive
                ? 'bottom-[calc(var(--bottom-shell-h,56px)+84px)]'
                : 'bottom-[calc(var(--bottom-shell-h,56px)+26px)]'
            }`}
          >
            <div className="px-4 py-2.5 rounded-xl border border-emerald-500/40 bg-[var(--surface-solid)]/95 text-emerald-500 dark:text-emerald-400 font-mono text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 text-center justify-center">
              <BellRing className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{notificationSuccessToast}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Fixed Shell: desktop ticker strip (lg+) and mobile bottom tab bar (<lg) */}
      <div id="bottom-shell" ref={bottomShellRef} className="fixed bottom-0 left-0 right-0 z-70">
        {/* Desktop-Only Fixed Ticker Strip: hidden on mobile/tablet (<lg) where top ticker + MobileTabBar own the chrome */}
        <div 
          id="tickers"
          className={`hidden ${showHeadlineView ? '' : 'lg:block'} border-t border-[var(--border)] shadow-2xl overflow-hidden lg:pb-[env(safe-area-inset-bottom,0px)] transition-colors duration-300 ${
            isDark || mode === 'crypto' ? 'bg-[#060608]' : 'bg-[#ffffff]'
          }`}
        >
          <StockTickerTape
            market={mode === 'crypto' ? 'crypto' : 'world'}
            isDark={isDark || mode === 'crypto'}
            activeQuery={query}
            marketQuotes={marketQuotes}
            articles={currentModeArticles}
            onOpenArticle={handleOpenReader}
            onSelectSymbol={handleTickerSelectSymbol}
          />
        </div>

        <MobileTabBar
          filter={filter}
          savedCount={modeSavedArticles.length}
          radarCount={radarMatchCount}
          toolsOpen={showToolsMenu}
          menuOrigin={toolsMenuOrigin}
          onSelectFeed={() => {
            setShowToolsMenu(false);
            if(hub)navigateHub('');
            setFilter('all');
            setActiveRegion('all');
            setQuery('');
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
          }}
          onSelectSaved={() => {
            setShowToolsMenu(false);
            handleSetFilter('saved');
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
          }}
          onSelectRadar={() => {
            setShowToolsMenu(false);
            handleSetFilter('radar');
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
          }}
          onToggleTools={() => {
            if (showToolsMenu) {
              setShowToolsMenu(false);
            } else {
              setToolsMenuOrigin('tools');
              setShowToolsMenu(true);
            }
          }}
        />
      </div>
    </div>
  );
}
