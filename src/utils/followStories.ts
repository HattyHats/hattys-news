import type { Article } from '../types';

export type Following = {
  root: Article;
  started: number;
  seen: number;
  updates: Article[];
  readLinks?: string[];
  lastRead?: number;
};
const storageKey='hattys_followed_v1';
export function readFollowing():Following[] {
  try {
    const revive=(a:Article)=>({...a,date:new Date(a.date)});
    return JSON.parse(localStorage.getItem(storageKey)||'[]').slice(0,30).map((f:Following)=>({
      ...f,root:revive(f.root),updates:f.updates.map(revive)
    }));
  } catch {return []}
}
export function writeFollowing(items:Following[]) {
  try {localStorage.setItem(storageKey,JSON.stringify(items));return true} catch{return false}
}
export function snapshot(a:Article):Article {
  const {id,title,src,link,mode,primaryCat,matchedCategories,date}=a;
  return {id,title,src,link,mode,primaryCat,matchedCategories,date,img:'',snippet:a.snippet?.slice(0,350)};
}
const generic = new Set('about across after ahead against amid among another before being could during first following from global higher into latest more news over prices says should since their these they this today under update what when where which will with world would market crypto bitcoin ethereum'.split(' '));
function terms(title:string){
  return new Set((title.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[]).filter(w=>!generic.has(w)));
}
export function relatedReport(a:Article,b:Article){
  if(a.mode!==b.mode||a.id===b.id||a.link===b.link||a.title===b.title)return false;
  const x=terms(a.title),y=terms(b.title);
  const common=[...x].filter(w=>y.has(w)).length;
  return common>=3 && common/Math.min(x.size,y.size)>=0.45;
}
export function addUpdates(follows:Following[],articles:Article[],now=Date.now()) {
  let changed=false;
  const next=follows.map(f=>{
    const cutoff=f.updates.length>=8 ? f.updates[7].date.getTime() : f.started;
    const known=new Set([f.root.link,...f.updates.map(a=>a.link)]);
    const fresh=articles.filter(a=>{
      const t=a.date.getTime();
      const exactHeading = f.root.mode === a.mode && normalizedHeading(a.title) && normalizedHeading(a.title) === normalizedHeading(f.root.title);
      if(!(t>cutoff && t<=now) || !a.link || a.link==='#'||known.has(a.link)||(!exactHeading && !relatedReport(f.root,a)))return false;
      known.add(a.link);
      return true;
    });
    if(!fresh.length)return f;
    changed=true;
    return {...f,updates:[...fresh.map(snapshot),...f.updates].sort((a,b)=>b.date.getTime()-a.date.getTime()).slice(0,8)};
  });
  return changed?next:follows;
}

function normalizedHeading(title: string) {
  return (title.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || []).join(' ');
}

function normalizedReportLink(link: string) {
  try {
    const url = new URL(link);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return '';
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key) || /^(fbclid|gclid|mc_cid|mc_eid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.href;
  } catch { return ''; }
}

function sharedTerms(a: string, b: string) {
  const left = terms(a), right = terms(b);
  let common = 0;
  for (const word of left) if (right.has(word)) common++;
  return {common, ratio:common / (new Set([...left,...right]).size || 1)};
}

function changedFacts(a: string, b: string) {
  // Different numbers, dates, or an explicit denial can make a near-copy
  // headline a genuinely different report. Preserve it as a possible update.
  const important = (text: string) =>
    (text.toLowerCase().match(/[+-]?\d+(?:[.,]\d+)*%?|\b(?:no|not|never|denies|denied|rejects|rejected)\b/g) || []).sort().join('|');
  return important(a) !== important(b);
}

function similarCoverage(first: Article, second: Article) {
  const link = normalizedReportLink(first.link);
  if (link && link === normalizedReportLink(second.link)) return true;
  const left = normalizedHeading(first.title);
  const right = normalizedHeading(second.title);
  // Exact headline matches can be reprints, but don't mask materially
  // different excerpts. With too little evidence, keep the label tentative.
  if (left && left === right) {
    if (!first.snippet || !second.snippet) return true;
    if (changedFacts(first.snippet, second.snippet)) return false;
    return normalizedHeading(first.snippet) === normalizedHeading(second.snippet)
      || sharedTerms(first.snippet, second.snippet).ratio >= 0.72;
  }
  if (changedFacts(first.title, second.title) || !first.snippet || !second.snippet
    || changedFacts(first.snippet, second.snippet)) return false;
  const headings = sharedTerms(first.title, second.title);
  const snippets = sharedTerms(first.snippet, second.snippet);
  return headings.common >= 4 && headings.ratio >= 0.83
    && snippets.common >= 7 && snippets.ratio >= 0.86;
}

export function isFollowUpdateUnread(thread: Following, article: Article) {
  const link = normalizedReportLink(article.link) || article.link;
  return article.date.getTime() > thread.seen && !(thread.readLinks || []).includes(link);
}

export function markFollowArticleOpened(follows: Following[], article: Article, now = Date.now()) {
  const target = normalizedReportLink(article.link) || article.link;
  if (!target) return follows;
  let changed = false;
  const next = follows.map(thread => {
    if (thread.root.mode !== article.mode) return thread;
    const report = [thread.root, ...thread.updates].find(entry => (normalizedReportLink(entry.link) || entry.link) === target);
    if (!report) return thread;
    changed = true;
    const links = Array.isArray(thread.readLinks) ? thread.readLinks : [];
    return {...thread, lastRead:now, readLinks:[target, ...links.filter(link => link !== target)].slice(0,24)};
  });
  return changed ? next : follows;
}

export function followCoverage(thread: Following) {
  const chronological = [...thread.updates].sort((a,b) => a.date.getTime() - b.date.getTime());
  const references = [thread.root];
  const reports: Article[] = [];
  const versions: Article[] = [];
  for (const article of chronological) {
    if (references.some(previous => similarCoverage(previous, article))) versions.unshift(article);
    else {
      references.push(article);
      reports.unshift(article);
    }
  }
  const unreadReports = reports.filter(article => isFollowUpdateUnread(thread, article));
  const unreadVersions = versions.filter(article => isFollowUpdateUnread(thread, article));
  return {reports, versions, unreadReports, unreadVersions};
}
