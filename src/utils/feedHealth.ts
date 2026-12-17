import type { Article, AppMode } from '../types';

export function feedStatus(received: number, total: number, hasStories: boolean, last: number) {
  const time = last ? new Date(last).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const counts = received + '/' + total + ' feeds returned stories';
  if (received) return counts + (received < total ? ' · Some sources did not return stories' : '') + (time ? ' · Checked ' + time : '');
  return 'Publisher feeds returned no stories' + (hasStories ? ' · Showing available coverage from cache or flash wires' : '') +
    (time ? ' · Last received ' + time : '');
}

export function lastFeedTime(mode: AppMode, timestamp?: number) {
  const key = 'hattys_feed_time_' + mode;
  try {
    if (timestamp) localStorage.setItem(key, String(timestamp));
    return Number(localStorage.getItem(key)) || 0;
  } catch { return timestamp || 0; }
}

export function storyKey(article: Pick<Article, 'src' | 'title' | 'link'>) {
  // Keep independent publishers for comparison, including identical syndicated titles.
  let link = publisherLink(article.link);
  if (link) {
    const url = new URL(link);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key) || /^(?:fbclid|gclid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
    }
    link = url.href;
  }
  return article.src + '|' + (link || article.title.toLowerCase().trim());
}

export function retainPreviousCoverage(fresh: Article[], previous: Article[], healthyPublishers: Set<string>, limit = 260) {
  const result = fresh.slice(0, limit);
  const seen = new Set(result.map(storyKey));
  const ids = new Set(result.map(article => article.id));
  for (const article of previous) {
    if (result.length >= limit) break;
    if (healthyPublishers.has(article.src)) continue;
    const key = storyKey(article);
    if (seen.has(key) || ids.has(article.id)) continue;
    seen.add(key);
    ids.add(article.id);
    result.push(article);
  }
  return result;
}

export function alertCandidate(articles: Article[], key: string, now = Date.now()) {
  const recent = articles.filter(a => a.date.getTime() <= now && a.date.getTime() > now - 4 * 3600000);
  const raw = localStorage.getItem(key);
  const seen = new Set<string>(raw ? JSON.parse(raw) : []);
  const next = raw ? recent.find(a => !seen.has(a.id)) : undefined;
  for (const a of recent) seen.add(a.id);
  localStorage.setItem(key, JSON.stringify([...seen].slice(-1500)));
  return next;
}

export function scheduleNewsRefresh(refresh: () => void) {
  let last = Date.now();
  const check = () => {
    if (document.hidden || Date.now() - last < 180000) return;
    last = Date.now();
    refresh();
  };
  const reconnect = () => { last = 0; check(); };
  const timer = window.setInterval(check, 180000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', reconnect);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('online', reconnect);
  };
}

export function publisherLink(value: string | null) {
  try {
    const url = new URL(value || '');
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    return url.href;
  } catch { return ''; }
}

export function shareStory(base: string, mode: AppMode, id: string, title: string, link: string) {
  const url = new URL(base);
  url.search = '';
  url.hash = '';
  url.searchParams.set('mode', mode);
  url.searchParams.set('story', id);
  if (title) url.searchParams.set('q', title.slice(0, 300));
  const source = publisherLink(link);
  if (source) url.searchParams.set('source', source);
  return url.href;
}
