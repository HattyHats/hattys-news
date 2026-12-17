import {FrontDesk} from './FrontDesk';
import {selectBrief} from '../../utils/frontDesk';
import type {FearGreedData} from '../../types';
import type {Alerts} from './PriceAlerts';
import {TrendDesk} from './TrendDesk';
import './insights.css';
import './editions.css';
import {ReaderDashboard,type Progress} from './ReaderDashboard';
import { lazy, Suspense, useMemo, useState, useEffect } from 'react';
import { Newspaper, Globe2, LayoutGrid, ChartLine, Clock3, Layers, SlidersHorizontal, X } from 'lucide-react';
import { matchesAnyRadarTerm, CRYPTO_RADAR_SUGGESTIONS, WORLD_RADAR_SUGGESTIONS } from '../../utils/radar';
import { collectStories } from '../../utils/dailyDesk';
import { formatTimeAgo } from '../../utils/formatters';
import type { AppMode, Article } from '../../types';
import './dailyDesk.css';

const Editions=lazy(()=>import('./Editions'));
const NewsExplorer=lazy(()=>import('./NewsExplorer'));
const PriceHistory=lazy(()=>import('./PriceHistory').then(m=>({default:m.PriceHistory})));
type Props={
  navigate:(view:string)=>void;
  sentiment:FearGreedData|null;openSentiment:()=>void;alerts:Alerts;history:Article[];persistent:boolean;calendar:()=>void;progress:Progress;
  mode:AppMode; articles:Article[]; clusters:Map<string,Article[]>; terms:string[]; since:number;
  add:(s:string)=>void; remove:(s:string)=>void; onRead:(a:Article)=>void;
  onCompare:(a:Article,related:Article[],tab:'compare'|'timeline')=>void;
  caughtUp:()=>void; allNew:()=>void;
};
export function DailyDesk({navigate,sentiment,openSentiment,alerts,history,persistent,calendar,progress,mode,articles,clusters,terms,since,add,remove,onRead,onCompare,caughtUp,allNew}:Props){
  const mapLabel=mode==='world'?'World map':'Heatmap';
  const [expanded,expand]=useState(()=>{try{return localStorage.getItem('hattys_more_tools')==='open'}catch{return false}})
  function toggleTools(){
    try{localStorage.setItem('hattys_more_tools',expanded?'closed':'open')}catch{}
    if(expanded)setPanel('')
    expand(!expanded)
  }
  const [mapHours,setMapHours]=useState(24);
  const [symbol,setSymbol]=useState('');
  const [windowMins,changeWindow]=useState(60);
  const [scope,chooseScope]=useState('Multiple sources');
  const multi=scope==='Multiple sources';
  const trends=scope==='Trends';
  const [now,updateTime]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>updateTime(Date.now()),30000);
    return ()=>clearInterval(timer);
  },[]);
  const [panel,setPanel]=useState('');
  const [limit,setLimit]=useState(6);
  const [term,setTerm]=useState('');
  const {fresh,mine,developing,latest,picks}=useMemo(()=>{
    const cutoff=now-windowMins*60000;
    const daily=collectStories(articles,clusters,now-86400000,now);
    const mine=daily.filter(s=>[s.article,...s.related].some(a=>matchesAnyRadarTerm(a,terms)))
    return {
      mine,picks:selectBrief(daily,mine,since),
      fresh:collectStories(articles,clusters,since,now),
      latest:daily.filter(s=>+s.article.date>cutoff),
      developing:daily.filter(s=>s.count>1 && +s.article.date>cutoff)
        .sort((a,b)=>b.count-a.count || +b.article.date- +a.article.date)
    };
  },[articles,clusters,since,terms,windowMins,now]);
  const gaps=latest.filter(s=>s.count===1 && +s.article.date<=now-15*60000);
  const tabs=[
    {label:'Editions',icon:Newspaper,total:0},
    {label:mapLabel,icon:mode==='world'?Globe2:LayoutGrid,total:0},
    {label:'For you',icon:SlidersHorizontal,total:mine.length},
    {label:'Catch up',icon:Clock3,total:fresh.length},
    {label:'Breaking',icon:Layers,total:developing.length},
    ...(mode==='crypto'?[{label:'Price & news',icon:ChartLine,total:0}]:[])
  ];
  const list=panel==='For you'?mine:panel==='Catch up'?fresh:multi?developing:scope==='Single source'?gaps:latest;
  const suggestions=mode==='crypto'?CRYPTO_RADAR_SUGGESTIONS:WORLD_RADAR_SUGGESTIONS;
  const options=[...terms,...suggestions.filter(s=>!terms.some(t=>t.toUpperCase()===s.toUpperCase()))];
  return <section className="daily-desk" aria-label="Daily briefing">
    <FrontDesk navigate={navigate} mode={mode} now={now} picks={picks} articles={articles} sentiment={sentiment} openSentiment={openSentiment} onRead={onRead}
      openMap={()=>{setMapHours(1);setPanel(mapLabel)}}
      customize={()=>setPanel('For you')}
      showTrends={()=>{chooseScope('Trends');changeWindow(360);setPanel('Breaking')}}/>
    <div className="quick-desk">
      <button aria-controls="extra-tools" aria-expanded={expanded||!!panel} onClick={()=>{if(panel&&!expanded)setPanel('');else toggleTools()}}>
      {expanded||panel?'Hide tools':mode==='crypto'?'Charts, heatmap & more':'Editions, trends & more'} <span aria-hidden="true">{expanded||panel?'−':'+'}</span></button>
      <button aria-pressed={panel==='Catch up'} onClick={()=>{setLimit(6);setPanel(panel==='Catch up'?'':'Catch up')}}>Catch up {fresh.length||''}</button>
      <button aria-pressed={panel==='Breaking'} onClick={()=>{setLimit(6);setPanel(panel==='Breaking'?'':'Breaking')}}>Breaking {developing.length||''}</button>
    </div>
    <div id="extra-tools" hidden={!expanded&&!panel}>
    <div className="desk-nav">
      <h2>Daily briefing</h2>
      {tabs.filter(t=>!['Catch up','Breaking'].includes(t.label)).map(({label,icon:Icon,total})=><button key={label} aria-expanded={panel===label} aria-controls="desk-content"
        onClick={()=>{setLimit(6);setMapHours(24);setSymbol('');setPanel(panel===label?'':label)}}><Icon size={15}/>{label}{total>0&&<b>{total}</b>}</button>)}
    </div>
    </div>
    <div id="desk-content" hidden={!panel}>
      <div className="desk-price"><h3>{panel==='Editions'?"Hatty's daily editions":panel===mapLabel?(mode==='world'?'World coverage':'Crypto heatmap'):panel==='For you'?'Your topics from My Desk':panel==='Catch up'?
        'Since '+new Date(since).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):
        panel==='Breaking'?'Breaking news desk':'Market timeline'}</h3>
        <button aria-label="Close daily briefing" onClick={()=>setPanel('')}><X size={18}/></button></div>
      {panel==='Breaking'&&<>
        <div className="desk-tools">
          {[30,60,360].map(n=><button key={n} aria-pressed={windowMins===n} onClick={()=>{changeWindow(n);setLimit(6)}}>
            {n===30?'30 min':n===60?'1 hour':'6 hours'}</button>)}
        </div>
        <div className="scope-switch" role="group" aria-label="Breaking news views">
          {['Multiple sources','All stories','Single source','Trends'].map(label=><button key={label} aria-pressed={scope===label}
            onClick={()=>{chooseScope(label);setLimit(6)}}>{label}</button>)}
        </div>
        {!trends&&<p>{scope==='Single source'?
          'Only one publisher matched in this feed after at least 15 minutes. Other coverage may exist.':
          latest.length+' recent stories / '+developing.length+' with related coverage. '+(multi?'Ranked by source count.':'Newest first.')+' Groups use headline similarity.'}</p>}
      </>}
      {panel==='For you'&&<>
        <ReaderDashboard progress={progress} terms={terms} onRead={onRead} chart={mode==='crypto'?s=>{setSymbol(s);setPanel('Price & news')}:undefined}/>
        <p>Choose up to 12 topics for this edition. Changes also apply to My Desk and its keyword alerts.</p>
        <div className="desk-tools">
          {options.map(t=><button key={t} disabled={terms.length>=12&&!terms.includes(t)} aria-pressed={terms.includes(t)}
            onClick={()=>terms.includes(t)?remove(t):add(t)}>{terms.includes(t)?'\u2713 ': '+ '}{t}</button>)}
          <form onSubmit={e=>{e.preventDefault();if(term.trim()&&terms.length<12){add(term);setTerm('')}}}>
            <input aria-label="Custom topic" maxLength={30} value={term} onChange={e=>setTerm(e.target.value)} placeholder="Country or keyword"/>
            <button disabled={!term.trim()||terms.length>=12}>Add</button>
          </form>
        </div>
      </>}
      {panel==='Editions'?<Suspense fallback={<p>Preparing your edition...</p>}><Editions mode={mode} history={history} persistent={persistent} calendar={calendar} terms={terms} onRead={onRead} timeline={(a,list)=>onCompare(a,list,'timeline')} now={now}/></Suspense>:
        panel===mapLabel?<Suspense fallback={<p>Loading coverage...</p>}><NewsExplorer key={mapHours} initialHours={mapHours} articles={articles} onRead={onRead}
        terms={terms} add={add} remove={remove} mode={mode} chart={s=>{setSymbol(s);setPanel('Price & news')}}/></Suspense>:
        panel==='Price & news'?<Suspense fallback={<p>Loading chart...</p>}><PriceHistory alerts={alerts} articles={articles} terms={symbol?[symbol]:terms} onRead={onRead}/></Suspense>:
        panel==='Breaking'&&trends?<TrendDesk mode={mode} history={history} now={now} minutes={windowMins} onRead={onRead}/>:panel&&<>
          <div className="desk-list">
            {list.slice(0,limit).map(({article:a,related,count})=><article key={a.id}>
              <button className="desk-story" onClick={()=>onRead(a)}><small>{panel==='Breaking'&&+a.date>now-900000&&<b>New &middot; </b>}{a.src} &middot; {formatTimeAgo(a.date)}</small>{a.title}</button>
              {count>1&&<div className="desk-links">
                <button onClick={()=>onCompare(a,related,'compare')}>Compare {count} sources</button>
                <button onClick={()=>onCompare(a,related,'timeline')}>Timeline</button>
              </div>}
            </article>)}
          </div>
          {list.length>limit&&<div className="desk-links"><button onClick={()=>setLimit(limit+6)}>Show more stories ({list.length-limit} left)</button></div>}
          {!list.length&&<p>{panel==='Catch up'?'You are caught up.':panel==='Breaking'?'No matches. Try a longer window or select All stories.':
            terms.length?'No matching headlines in the last 24 hours.':'Pick a topic above to build your briefing.'}</p>}
          {panel==='Catch up'&&fresh.length>0&&<div className="desk-tools">
            <button onClick={allNew}>See all new reports</button>
            <button onClick={caughtUp}>Mark all caught up</button>
          </div>}
        </>}
    </div>
  </section>
}
