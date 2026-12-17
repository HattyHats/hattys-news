import type { Article } from '../types';

export function collectStories(articles: Article[], clusters: Map<string,Article[]>, since: number, now: number) {
  const reports = articles.filter(a => +a.date > since && +a.date <= now)
    .sort((a,b)=> +b.date - +a.date);
  const used = new Set<string>();
  return reports.flatMap(article => {
    if (used.has(article.id)) return [];
    const related = (clusters.get(article.id) || []).filter(a => a.id !== article.id && +a.date <= now);
    const sources = new Set([article.src,...related.map(a=>a.src)]);
    for (const a of [article,...related]) used.add(a.id);
    return [{article,related,count:sources.size}];
  });
}

export function parseCandles(rows: unknown, now:number, interval:number) {
  const points = new Map<number,number>();
  if (Array.isArray(rows)) for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [seconds,,,,close] = row;
    const end = seconds*1000 + interval;
    if (Number.isFinite(seconds) && Number.isFinite(close) && close>0 && end<=now && end>now-86400000)
      points.set(end,close);
  }
  return [...points].sort(([a],[b])=>a-b);
}
