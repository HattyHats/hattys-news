import type { Article } from '../types';
import { publisherLink } from './feedHealth';

type Report = Pick<Article, 'id' | 'title' | 'snippet' | 'link' | 'src'>;
export type PhraseEvidence = { wording: string; reports: Report[] };
export type SharedLink = { link: string; wire?: string; reports: Report[] };

const filler = new Set('about after also and before but can could for from had has have here into its just may more most new not now of one only other out over said says some than that the their them then there these they this through to under upon was were what when where which who why will with would you your'.split(' '));

function articleLink(value: string) {
  const href = publisherLink(value);
  if (!href) return '';
  const url = new URL(href);
  // Skip bare homepages, section links and publisher search pages, which are not article identities.
  if (url.pathname === '/' || /\/(?:search|rss|feed|feeds|videos?)\/?$/i.test(url.pathname)) return '';
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || /^(?:fbclid|gclid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.href;
}

function wireName(link: string) {
  const { hostname, pathname } = new URL(link);
  if (['www.reuters.com', 'reuters.com'].includes(hostname)
    && /^\/(?:[^/]+\/)+[^/]+-\d{4}-\d{2}-\d{2}\/?$/i.test(pathname)) return 'Reuters';
  if (['www.apnews.com', 'apnews.com'].includes(hostname)
    && /^\/article\/(?:[\w-]+-)?[a-f\d]{32}\/?$/i.test(pathname)) return 'Associated Press';
}

export function officialWireLink(value: string) {
  const link = articleLink(value);
  return link && wireName(link) ? link : '';
}

export function sharedWireLinks(reports: Report[]): SharedLink[] {
  const groups = new Map<string, Report[]>();
  for (const report of reports) {
    const link = officialWireLink(report.link);
    // Only recognized article permalinks are sufficient to mark a group as sharing a wire report.
    if (!link) continue;
    const group = groups.get(link) || [];
    group.push(report);
    groups.set(link, group);
  }
  return [...groups].filter(([, group]) => new Set(group.map(a => a.src)).size > 1)
    .map(([link, group]) => ({ link, wire: wireName(link), reports: group }));
}

export function repeatedWording(reports: Report[]): PhraseEvidence[] {
  const index = new Map<string, { wording: string; reports: Report[] }>();
  for (const report of reports) {
    const seen = new Set<string>();
    for (const field of [report.title, (report.snippet || '').slice(0, 550)]) {
      const tokens = Array.from(field.matchAll(/[\p{L}\p{N}][\p{L}\p{N}’'%-]*/gu));
      for (let start = 0; start < tokens.length; start++) {
        for (const size of [4, 3, 2]) {
          const window = tokens.slice(start, start + size);
          if (window.length !== size) continue;
          const last = window[size - 1];
          const wording = field.slice(window[0].index, (last.index ?? 0) + last[0].length);
          // Don't join across punctuation or quote fragments, and require non-filler edges.
          if (!/^[\p{L}\p{N}’'%-]+(?:\s+[\p{L}\p{N}’'%-]+)+$/u.test(wording)) continue;
          const normalized = window.map(token => token[0].toLocaleLowerCase('en-US'));
          if (filler.has(normalized[0]) || filler.has(normalized.at(-1)!)) continue;
          if (normalized.filter(term => term.length > 2 && !filler.has(term)).length < 2) continue;
          const key = normalized.join(' ');
          if (seen.has(key)) continue;
          seen.add(key);
          const entry = index.get(key) || { wording, reports: [] };
          entry.reports.push(report);
          index.set(key, entry);
        }
      }
    }
  }
  const ranked = [...index.values()].filter(entry => new Set(entry.reports.map(report => report.src)).size > 1)
    .sort((a,b) => b.reports.length - a.reports.length || b.wording.split(/\s+/).length - a.wording.split(/\s+/).length);
  const result: PhraseEvidence[] = [];
  for (const entry of ranked) {
    const value = entry.wording.toLowerCase();
    if (result.some(other => other.wording.toLowerCase().includes(value) || value.includes(other.wording.toLowerCase()))) continue;
    result.push(entry);
    if (result.length >= 4) break;
  }
  return result;
}
