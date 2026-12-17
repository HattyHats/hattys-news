import type { AppMode, FeedConfig } from '../types';

export type SourceOutcome = 'stories' | 'empty' | 'unavailable';
export type SourceResult = { outcome: SourceOutcome; fetchedAt?: number };
export type SourceHealthEntry = { url: string; publisher: string; outcome: SourceOutcome; fetchedAt?: number };

export function verifiedFeedTime(value: unknown): number | undefined {
  // Only timestamps explicitly supplied by our API are evidence of an actual upstream fetch.
  const timestamp = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= Date.now() + 300_000 ? timestamp : undefined;
}

export function summarizeSources(mode: AppMode, feeds: FeedConfig[], results: Map<string, SourceResult>): SourceHealthEntry[] {
  const key = 'hattys_source_fetch_v1_' + mode;
  let previous: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || 'null');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) previous = parsed;
  } catch {}
  const timestamps: Record<string, number> = {};
  const entries = feeds.map(feed => {
    const result = results.get(feed.u);
    const fetchedAt = Math.max(verifiedFeedTime(result?.fetchedAt) || 0, verifiedFeedTime(previous[feed.u]) || 0) || undefined;
    if (fetchedAt) timestamps[feed.u] = fetchedAt;
    return { url: feed.u, publisher: feed.n, outcome: result?.outcome || 'unavailable', fetchedAt } satisfies SourceHealthEntry;
  });
  try { localStorage.setItem(key, JSON.stringify(timestamps)); } catch {}
  return entries;
}
