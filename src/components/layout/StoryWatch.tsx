import { useEffect, useMemo, useState } from 'react';
import { BellPlus, ChevronDown, ExternalLink, Newspaper, X } from 'lucide-react';
import type { AppMode, Article } from '../../types';
import { addUpdates, followCoverage, isFollowUpdateUnread, markFollowArticleOpened, readFollowing, snapshot, writeFollowing, type Following } from '../../utils/followStories';
import { publisherLink } from '../../utils/feedHealth';
import './storyWatchChanges.css';

export function useStoryWatch(mode: AppMode, articles: Article[], readerArticle: Article | null = null) {
  const [items,setItems] = useState(readFollowing);
  const [temporary,setTemporary] = useState(false);
  const [expanded,setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [mode]);
  useEffect(() => {
    setItems(prev => addUpdates(prev, articles));
  }, [articles]);
  useEffect(() => {
    if (readerArticle) setItems(prev => markFollowArticleOpened(prev, readerArticle));
  }, [readerArticle]);
  useEffect(() => { setTemporary(!writeFollowing(items)); }, [items]);
  const threads = useMemo(() => items.filter(f=>f.root.mode===mode), [items,mode]);
  const archive = useMemo(() => threads.flatMap(f=>[f.root,...f.updates]),[threads]);
  function toggle(article:Article) {
    const now=Date.now();
    setItems(prev=>{
      const existing=prev.find(f=>f.root.link===article.link && f.root.mode===article.mode);
      if(existing)return prev.filter(f=>f!==existing);
      if(prev.length>=30)return prev;
      return [{root:snapshot(article),started:now,seen:now,lastRead:now,updates:[]},...prev];
    });
  }
  function markSeen(thread:Following) {
    // Only mark reports already on this screen as read. A later discovery
    // with an earlier publication time must not be cleared by this click.
    const now=Date.now();
    let viewed = [thread];
    for (const article of thread.updates) viewed = markFollowArticleOpened(viewed, article, now);
    const reviewed = viewed[0];
    setItems(prev=>prev.map(f=>f.root.link===thread.root.link && f.root.mode===thread.root.mode
      ? {...f, readLinks:[...new Set([...(reviewed.readLinks||[]),...(f.readLinks||[])])].slice(0,24)} : f));
  }
  return {threads,archive,temporary,expanded,setExpanded,toggle,markSeen,atLimit:items.length>=30};
}

function PublishedTime({value}: {value: Date | number}) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= 0) return <span>Publication time unavailable</span>;
  const utc = date.toISOString().slice(0,16).replace('T',' ') + ' UTC';
  return <time dateTime={date.toISOString()}>{utc}</time>;
}

type Props = {
  watch:ReturnType<typeof useStoryWatch>;
  articles:Article[];
  onRead:(article:Article)=>void;
  onCompare:(article:Article,related:Article[],tab:'compare'|'timeline')=>void;
};

export function StoryWatch({watch,articles,onRead,onCompare}:Props) {
  const {threads,expanded,setExpanded,markSeen,toggle}=watch;
  const lookup=(article:Article)=>articles.find(a=>a.link===article.link) || article;
  const ordered=useMemo(() => threads.map(thread=>({thread, ...followCoverage(thread)}))
    .sort((a,b)=>b.unreadReports.length-a.unreadReports.length
      || b.unreadVersions.length-a.unreadVersions.length
      || (b.thread.updates[0]?.date.getTime()||b.thread.started)-(a.thread.updates[0]?.date.getTime()||a.thread.started)), [threads]);
  const reportCount=ordered.reduce((n,entry)=>n+entry.unreadReports.length,0);
  const versionCount=ordered.reduce((n,entry)=>n+entry.unreadVersions.length,0);

  function reportRow(article: Article, thread: Following, primary = false) {
    const publisher = publisherLink(article.link);
    return <div className={primary ? 'watch-change-lead' : 'watch-change-row'} key={article.link}>
      <small>{!primary && isFollowUpdateUnread(thread, article) && <b>Unread · </b>}{article.src} · <PublishedTime value={article.date}/></small>
      <button type="button" className="watch-update" onClick={()=>onRead(lookup(article))}>{article.title}</button>
      {primary && article.snippet?.trim() && <p>{article.snippet}</p>}
      {publisher && <a className="watch-change-source" href={publisher} target="_blank" rel="noopener noreferrer" aria-label={`Original report: ${article.title}`}>
        Original report <ExternalLink size={12} aria-hidden="true"/>
      </a>}
    </div>;
  }

  return <section className="watch" aria-label="Followed stories">
    <button type="button" className="watch-switch" aria-expanded={expanded} aria-controls="story-watch" onClick={()=>setExpanded(!expanded)}>
      <BellPlus size={16}/><strong>Following</strong><span>{threads.length}</span>
      {reportCount>0 && <b>{reportCount} new {reportCount === 1 ? 'report' : 'reports'}</b>}
      {reportCount===0 && versionCount>0 && <b>{versionCount} similar</b>}
      <ChevronDown size={15} style={{transform:expanded?'rotate(180deg)':'none'}}/>
    </button>
    <div id="story-watch" hidden={!expanded}>
      <h3>{reportCount || versionCount ? 'What’s changed since you read' : 'Stories you follow'}</h3>
      <p>{threads.length ? 'Hatty’s News matches headlines from available feeds and separates likely reprints. A match is not a verified development.' : 'Open a headline and choose Follow story. New reports with similar headlines will appear here.'} {watch.temporary?'Storage unavailable. Changes last only for this visit.':'Saved in this browser.'}</p>
      {ordered.map(({thread,reports,versions,unreadReports,unreadVersions})=>{
        const newest = unreadReports[0];
        const moreReports = newest ? reports.filter(article => article.link !== newest.link) : reports;
        return <article key={thread.root.link}>
          <div className="watch-row">
            <button type="button" className="watch-title" onClick={()=>onRead(lookup(thread.root))}>{thread.root.title}</button>
            <button type="button" className="watch-action" onClick={()=>toggle(thread.root)} aria-label={'Unfollow '+thread.root.title}><X size={14}/> Unfollow</button>
          </div>
          <small>Followed report: {thread.root.src} · <PublishedTime value={thread.root.date}/></small>
          {thread.lastRead && <p className="watch-last-read">Last opened here: <PublishedTime value={thread.lastRead}/></p>}
          {newest ? <div className="watch-change">
            <strong>Newest unread report</strong>
            {reportRow(newest,thread,true)}
          </div> : <p>{thread.updates.length ? 'No unread distinct report in the coverage we have.' : 'Waiting for new coverage.'}</p>}
          {!!moreReports.length && <details className="watch-change-more">
            <summary>{newest ? 'More reports' : 'Past reports'} ({moreReports.length})</summary>
            {moreReports.map(article=>reportRow(article,thread))}
          </details>}
          {!!versions.length && <details className="watch-change-more">
            <summary>Similar coverage ({versions.length}){unreadVersions.length ? ` · ${unreadVersions.length} unread` : ''}</summary>
            <p>These may be reposts or versions of an earlier headline.</p>
            {versions.map(article=>reportRow(article,thread))}
          </details>}
          {thread.updates.length>0 && <div className="watch-row watch-change-actions">
            <button type="button" className="watch-action" onClick={()=>onCompare(lookup(thread.root),thread.updates.map(lookup),'timeline')}><Newspaper size={14}/> View timeline</button>
            {(unreadReports.length>0 || unreadVersions.length>0) && <button type="button" className="watch-action" onClick={()=>markSeen(thread)}>Mark updates read</button>}
          </div>}
        </article>;
      })}
    </div>
  </section>
}
