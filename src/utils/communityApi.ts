import { AppMode } from '../types';
import { PulseVote } from './communityPulse';

export interface LiveVoteTally {
  up: number;
  down: number;
}

export interface DailyCallCrowdData {
  mode: AppMode;
  day: string;
  up: number;
  down: number;
  total: number;
  upPct: number;
  downPct: number;
  live: boolean;
}

export async function fetchDailyCallCrowd(mode: AppMode, day: string): Promise<DailyCallCrowdData | null> {
  try {
    const res = await fetch(
      `/api/community?type=call&mode=${encodeURIComponent(mode)}&day=${encodeURIComponent(day)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok) return null;
    return {
      mode,
      day,
      up: Number(data.up) || 0,
      down: Number(data.down) || 0,
      total: Number(data.total) || 0,
      upPct: Number(data.upPct) || 50,
      downPct: Number(data.downPct) || 50,
      live: Boolean(data.live),
    };
  } catch {
    return null;
  }
}

export async function postDailyCallCrowd(
  mode: AppMode,
  day: string,
  direction: 'up' | 'down'
): Promise<DailyCallCrowdData | null> {
  try {
    const res = await fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'call', mode, day, direction }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok) return null;
    return {
      mode,
      day,
      up: Number(data.up) || 0,
      down: Number(data.down) || 0,
      total: Number(data.total) || 0,
      upPct: Number(data.upPct) || 50,
      downPct: Number(data.downPct) || 50,
      live: Boolean(data.live),
    };
  } catch {
    return null;
  }
}

export async function fetchPulseBatch(articleIds: string[]): Promise<Record<string, LiveVoteTally> | null> {
  if (articleIds.length === 0) return {};
  try {
    const qs = encodeURIComponent(articleIds.slice(0, 40).join(','));
    const res = await fetch(`/api/community?type=pulse&ids=${qs}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok || !data.counts || typeof data.counts !== 'object') return null;
    return data.counts as Record<string, LiveVoteTally>;
  } catch {
    return null;
  }
}

export async function postPulseVote(
  articleId: string,
  prevVote: PulseVote | null,
  nextVote: PulseVote | null
): Promise<LiveVoteTally | null> {
  try {
    const res = await fetch('/api/community', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'pulse', articleId, prevVote, nextVote }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !data.ok) return null;
    return {
      up: Math.max(0, Number(data.up) || 0),
      down: Math.max(0, Number(data.down) || 0),
    };
  } catch {
    return null;
  }
}
