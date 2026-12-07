import { AppMode, Article } from '../types';

export type PulseVote = 'up' | 'down';

export interface StoryPulseData {
  upVotes: number;
  downVotes: number;
  totalVotes: number;
  liveCrowdVotes: number;
  upPct: number;
  downPct: number;
  userVote: PulseVote | null;
  /** False when nobody has voted yet — the UI must not show a sentiment split. */
  hasVotes: boolean;
  upLabel: string;
  downLabel: string;
  upShortLabel: string;
  downShortLabel: string;
  dominantSentiment: 'up' | 'down' | 'neutral';
}

const PULSE_STORAGE_KEY = 'hattys_community_votes_v1';

export function loadUserPulseVotes(): Record<string, PulseVote> {
  try {
    const raw = localStorage.getItem(PULSE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {}
  return {};
}

export function saveUserPulseVote(articleId: string, vote: PulseVote | null, currentMap: Record<string, PulseVote>): Record<string, PulseVote> {
  const next = { ...currentMap };
  if (vote === null) {
    delete next[articleId];
  } else {
    next[articleId] = vote;
  }
  try {
    // Keep most recent 300 votes so localStorage stays compact
    const keys = Object.keys(next);
    if (keys.length > 300) {
      delete next[keys[0]];
    }
    localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Community pulse for a story.
 *
 * Only real signals are reported: the anonymous cross-user tally from /api/community
 * (`liveCrowd`) and, until that tally has synced, this reader's own vote.
 * Earlier versions synthesised 22-96 "votes" from a hash of the article id, which made
 * every story look like it had a crowd behind it. Do not reintroduce a synthetic base.
 */
export function computeStoryPulse(
  article: Pick<Article, 'id' | 'title' | 'snippet' | 'mode'>,
  fallbackMode: AppMode,
  userVote: PulseVote | null,
  liveCrowd?: { up: number; down: number } | null
): StoryPulseData {
  const effectiveMode = article.mode || fallbackMode;

  const liveUp = Math.max(0, Math.floor(Number(liveCrowd?.up) || 0));
  const liveDown = Math.max(0, Math.floor(Number(liveCrowd?.down) || 0));
  const liveCrowdVotes = liveUp + liveDown;

  let upVotes = liveUp;
  let downVotes = liveDown;

  // The tally already includes this reader's vote once it syncs, so only count the
  // local vote while the server count is still empty (avoids double counting).
  if (liveCrowdVotes === 0 && userVote) {
    if (userVote === 'up') upVotes = 1;
    else downVotes = 1;
  }

  const totalVotes = upVotes + downVotes;
  const hasVotes = totalVotes > 0;
  const upPct = hasVotes ? Math.round((upVotes / totalVotes) * 100) : 50;
  const downPct = hasVotes ? 100 - upPct : 50;

  const dominantSentiment: 'up' | 'down' | 'neutral' = !hasVotes
    ? 'neutral'
    : upPct >= 58
      ? 'up'
      : downPct >= 58
        ? 'down'
        : 'neutral';

  return {
    upVotes,
    downVotes,
    totalVotes,
    liveCrowdVotes,
    upPct,
    downPct,
    userVote,
    hasVotes,
    upLabel: effectiveMode === 'world' ? 'HIGH IMPACT' : 'BULLISH',
    downLabel: effectiveMode === 'world' ? 'OVERHYPED' : 'BEARISH',
    upShortLabel: effectiveMode === 'world' ? 'IMPACT' : 'BULL',
    downShortLabel: effectiveMode === 'world' ? 'NOISE' : 'BEAR',
    dominantSentiment,
  };
}
