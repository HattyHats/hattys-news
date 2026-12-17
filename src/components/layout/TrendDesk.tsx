import {useMemo,useState} from 'react';
import {CURATED_TRENDING_ENTITIES} from '../../utils/clustering';
import {topicWeek} from '../../utils/frontDesk';
import {topicActivity} from '../../utils/insights';
import {formatTimeAgo} from '../../utils/formatters';
import type {AppMode,Article} from '../../types';

export function TrendDesk({mode,history,now,minutes,onRead}:{mode:AppMode;history:Article[];now:number;minutes:number;onRead:(a:Article)=>void}){
  const topics=useMemo(()=>topicActivity(history,CURATED_TRENDING_ENTITIES[mode],now,minutes),[history,now,mode,minutes]);
  const [name,pick]=useState('');
  const active=topics.find(t=>t.label===name)||topics[0];
  if(!active)return <p>No matching topics yet. Try a longer window.</p>;
  const pattern=CURATED_TRENDING_ENTITIES[mode].find(d=>d.label===active.label)!.regex;
  const week=topicWeek(history,pattern,now);
  const max=Math.max(...topics.map(t=>t.rows.length));
  return <div className="trend-desk">
    <div><h3>{mode==='world'?'World':'Crypto'} trends</h3>
      <p>Report counts by topic, ranked by change from the preceding {minutes} minutes. Counts reflect this browser's available feed history.</p>
      {topics.map(t=><button key={t.label} aria-pressed={t===active} onClick={()=>pick(t.label)}>
        <span>{t.label}</span><i><b style={{width:(100*t.rows.length/max)+'%'}}/></i>
        <span>{t.rows.length}</span><strong>{t.delta>0?'+':''}{t.delta}</strong>
      </button>)}
    </div>
    <section><h3>{active.label}</h3><p>{active.rows.length} reports from {active.sources} outlets &middot; {active.previous} {active.previous===1?'report':'reports'} in the preceding window.</p>
      <div className="week-chart" aria-label="Seven 24-hour report counts">
        {week.map((n,i)=><div key={i}><b>{n}</b><i style={{height:60*n/Math.max(1,...week)}}/><small>{i===6?'Last 24h':'−'+(6-i)+'d'}</small></div>)}
      </div>
      <p>Seven rolling days of reports stored here. Low counts can reflect gaps in your history.</p>
      {active.rows.slice(0,5).map(a=><button className="desk-story" key={a.id} onClick={()=>onRead(a)}>
        <small>{a.src} &middot; {formatTimeAgo(a.date)}</small>{a.title}</button>)}
    </section>
  </div>
}
