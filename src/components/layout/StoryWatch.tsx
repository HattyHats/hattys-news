import { useEffect, useMemo, useState } from 'react';
import { BellPlus, ChevronDown, Newspaper, X } from 'lucide-react';
import type { AppMode, Article } from '../../types';
import { addUpdates, readFollowing, snapshot, writeFollowing, type Following } from '../../utils/followStories';
import { formatTimeAgo } from '../../utils/formatters';

export function useStoryWatch(mode: AppMode, articles: Article[]) {
  const [items,setItems] = useState(readFollowing);
  const [temporary,setTemporary] = useState(false);
  const [expanded,setExpanded] = useState(false);
  useEffect(() => { setExpanded(false); }, [mode]);
  useEffect(() => {
    setItems(prev => addUpdates(prev, articles));
  }, [articles]);
  useEffect(() => { setTemporary(!writeFollowing(items)); }, [items]);
  const threads = useMemo(() => items.filter(f=>f.root.mode===mode), [items,mode]);
  const archive = useMemo(() => threads.flatMap(f=>[f.root,...f.updates]),[threads]);
  function toggle(article:Article) {
    const now=Date.now();
    setItems(prev=>{
      const existing=prev.find(f=>f.root.link===article.link && f.root.mode===article.mode);
      if(existing)return prev.filter(f=>f!==existing);
      if(prev.length>=30)return prev;
      return [{root:snapshot(article),started:now,seen:now,updates:[]},...prev];
    });
  }
  function markSeen(thread:Following) {
    const now=Date.now();
    setItems(prev=>prev.map(f=>f===thread?{...f,seen:now}:f));
  }
  return {threads,archive,temporary,expanded,setExpanded,toggle,markSeen,atLimit:items.length>=30};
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
  const unread=(f:Following)=>f.updates.filter(a=>a.date.getTime()>f.seen).length;
  const count=threads.reduce((n,f)=>n+unread(f),0);
  const ordered=[...threads].sort((a,b)=>unread(b)-unread(a) || (b.updates[0]?.date.getTime()||b.started)-(a.updates[0]?.date.getTime()||a.started));
  return <section className="watch" aria-label="Followed stories">
    <button type="button" className="watch-switch" aria-expanded={expanded} aria-controls="story-watch" onClick={()=>setExpanded(!expanded)}>
      <BellPlus size={16}/><strong>Following</strong><span>{threads.length}</span>
      {count>0 && <b>{count} new</b>}
      <ChevronDown size={15} style={{transform:expanded?'rotate(180deg)':'none'}}/>
    </button>
    <div id="story-watch" hidden={!expanded}>
      <h3>{count ? 'New coverage since you checked' : 'Stories you follow'}</h3>
      <p>{threads.length ? 'Related headlines are matched automatically when the feed refreshes. Up to eight updates per story.' : 'Open a headline and choose Follow story. New reports with similar headlines will appear here.'} {watch.temporary?'Storage unavailable. Changes last only for this visit.':'Saved in this browser.'}</p>
      {ordered.map(thread=><article key={thread.root.link}>
        <div className="watch-row">
          <button className="watch-title" onClick={()=>onRead(lookup(thread.root))}>{thread.root.title}</button>
          <button className="watch-action" onClick={()=>toggle(thread.root)} aria-label={'Unfollow '+thread.root.title}><X size={14}/> Unfollow</button>
        </div>
        <small>{thread.root.src} · {formatTimeAgo(thread.root.date)}</small>
        {!thread.updates.length && <p>Waiting for new coverage.</p>}
        {thread.updates.map(a=><button key={a.link} className="watch-update" onClick={()=>onRead(lookup(a))}>
          <small>{a.date.getTime()>thread.seen && <b>New </b>}{a.src} · {formatTimeAgo(a.date)}</small>{a.title}
        </button>)}
        {thread.updates.length>0 && <div className="watch-row">
          <button className="watch-action" onClick={()=>onCompare(lookup(thread.root),thread.updates.map(lookup),'timeline')}><Newspaper size={14}/> View timeline</button>
          {unread(thread)>0 && <button className="watch-action" onClick={()=>markSeen(thread)}>Mark updates read</button>}
        </div>}
      </article>)}
    </div>
  </section>
}
