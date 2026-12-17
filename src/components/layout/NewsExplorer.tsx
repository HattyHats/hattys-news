import {useState,useEffect,useMemo} from 'react';
import {countryIndex,countryPaths,extras,type Country} from '../../utils/atlas';
import {coins,watchPrices,marketStatus,type Board} from '../../utils/marketStream';
import {matchesSingleRadarTerm} from '../../utils/radar';
import {formatTimeAgo} from '../../utils/formatters';
import type {Article,AppMode} from '../../types';
import './explorer.css';

type Props={
  initialHours:number;
  articles:Article[];mode:AppMode;terms:string[];add:(s:string)=>void;remove:(s:string)=>void;
  onRead:(a:Article)=>void;chart:(symbol:string)=>void;
};
function Heatmap({active,pick,symbols}:{symbols:string[];active:string;pick:(s:string)=>void}){
  const [board,setBoard]=useState<Board>({});
  useEffect(()=>watchPrices(setBoard),[]);
  const tick=board[active];
  return <>
    <div className="heatmap">{symbols.map(s=>{
      const t=board[s],status=marketStatus(t),valid=t && status!=='Stale';
      const change=valid?t.change:undefined;
      const fill=change? (change>0?'#087e63':'#bd344d'):'#344256';
      const intensity=change?Math.min(100,35+Math.abs(change)*11):70;
      return <button key={s} aria-pressed={active===s} onClick={()=>pick(s)}
        style={{background:'color-mix(in srgb,'+fill+' '+intensity+'%,#111c2c)'}}>
        <strong>{s}</strong><b>{change===undefined?'\u2014':(change>0?'+':'')+change.toFixed(2)+'%'}</b>
        <span>{valid?t.price.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:t.price<1?5:2}):status}</span>
      </button>
    })}</div>
    <p>24-hour change in USD. Stronger colors show larger moves. Gray indicates flat or missing data.</p>
    <p>{active} &middot; {marketStatus(tick)} {tick&&' / '+tick.source+' / '+new Date(tick.at).toLocaleTimeString()}</p>
  </>;
}

let cached:Country[]=[];
export default function NewsExplorer({initialHours,articles,mode,terms,add,remove,onRead,chart}:Props){
  const world=mode==='world';
  const [shapes,setShapes]=useState(cached);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const [hover,setHover]=useState('');
  const [selection,select]=useState('');
  const [hours,setHours]=useState(initialHours);
  const [limit,setLimit]=useState(4);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return ()=>clearInterval(timer)},[]);
  useEffect(()=>{
    if(!world||shapes.length)return;
    const ctrl=new AbortController();
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json',
      {signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(10000)]),referrerPolicy:'no-referrer'})
      .then(r=>r.json()).then(data=>{
        if(ctrl.signal.aborted)return;
        const result=countryPaths(data);
        if(!result.length)throw Error();
        cached=result;
        setShapes(result);
      }).catch(()=>{if(!ctrl.signal.aborted)setFailed(true)});
    return ()=>ctrl.abort();
  },[world,attempt,shapes]);
  const reports=useMemo(()=>articles.filter(a=>+a.date<=now&&+a.date>now-hours*3600000)
    .sort((a,b)=>+b.date- +a.date),[articles,hours,now]);
  const index=useMemo(()=>world?countryIndex([...shapes.map(c=>c.name),...extras],reports):
    new Map(Object.keys(coins).map(s=>[s,reports.filter(a=>matchesSingleRadarTerm(a,s))])),[world,shapes,reports]);
  const ranked=[...index.keys()].sort((a,b)=>index.get(b)!.length-index.get(a)!.length||a.localeCompare(b));
  const [onlyPinned,showPinned]=useState(false);
  const symbols=Object.keys(coins);
  const isPinned=(s:string)=>terms.find(t=>[s.toLowerCase(),coins[s as keyof typeof coins]].includes(t.toLowerCase()));
  const pinned=symbols.filter(isPinned);
  const filtered=onlyPinned&&pinned.length>0;
  const active=filtered&&!pinned.includes(selection)?pinned[0]:selection||(world?(index.get(ranked[0])?.length?ranked[0]:'United States'):
    terms.map(t=>t.toUpperCase()).find(t=>index.has(t))||'BTC');
  const items=index.get(active)||[];
  const linked=world?terms.find(t=>t.toLowerCase()===active.toLowerCase()):isPinned(active);
  const pick=(name:string)=>{select(name);setLimit(4)};
  const count=(name:string)=>index.get(name)?.length||0;
  return <div className="explorer">
    <div>
      {world?<><div className="map-header">
        <strong aria-live="polite">{hover||active} &middot; {count(hover||active)} reports</strong>
        <div>{[1,6,24].map(h=><button key={h} aria-pressed={hours===h} onClick={()=>{setHours(h);select('');setLimit(4)}}>{h}h</button>)}</div>
      </div>
      {hours===1&&<p role="status">Breaking map · {reports.length} reports in the last hour · {ranked.filter(count).length} places mentioned. Select a country for its coverage.</p>}
      {shapes.length?<svg viewBox="0 0 720 292" className="atlas" role="group" aria-label="Reports by country" onMouseLeave={()=>setHover('')}>
        {shapes.map(({name,path})=><path key={name} d={path} fillRule="evenodd"
          role="button" aria-label={name+', '+count(name)+' reports'} aria-pressed={active===name}
          fill={active===name?'#ffcc70':count(name)>=10?'#69d9ff':count(name)>=4?'#318ad3':count(name)?'#285892':'#28394d'}
          onClick={()=>pick(name)} onMouseEnter={()=>setHover(name)}>
          <title>{name+' / '+count(name)}</title>
        </path>)}
      </svg>:failed?<p>Map unavailable. Use the country list or <button onClick={()=>{setFailed(false);retry(attempt+1)}}>retry map</button>.</p>:<p role="status">Loading country borders...</p>}
      <div className="atlas-key">{['0','1-3','4-9','10+','Selected'].map(s=><span key={s}>{s}</span>)}</div>
      <select aria-label="Choose country" value={active} onChange={e=>pick(e.target.value)}>
        {[...ranked].sort().map(name=><option key={name} value={name}>{name} ({count(name)})</option>)}
      </select>
      <div className="country-shortcuts">{ranked.filter(count).slice(0,5).map(s=><button key={s} aria-pressed={active===s} onClick={()=>pick(s)}>{s} {count(s)}</button>)}</div>
      <p>Counts use country names and selected keywords in headlines and summaries. A report may mention several places. Map from Natural Earth via World Atlas.</p>
      </>:<><div className="desk-tools"><button aria-pressed={!filtered} onClick={()=>showPinned(false)}>All {symbols.length}</button><button disabled={!pinned.length} aria-pressed={filtered} onClick={()=>showPinned(true)}>Watchlist ({pinned.length})</button><button onClick={()=>linked?remove(linked):add(active)} disabled={!linked&&terms.length>=12}>{linked?"Remove ":"Watch "}{active}</button></div><Heatmap active={active} pick={pick} symbols={filtered?pinned:symbols}/><p>Watchlist choices also update My Desk topics and keyword alerts.</p></>}
    </div>
    <div className="explorer-feed">
      <h3>{active} &middot; {items.length} {items.length===1?'report':'reports'}</h3>
      <div className="desk-links">
        {world&&<button disabled={!linked&&terms.length>=12} aria-pressed={!!linked} onClick={()=>linked?remove(linked):add(active)}>
          {linked?'Remove from My Desk':terms.length>=12?'My Desk full':'+ Add to My Desk'}</button>}
        {!world&&<button onClick={()=>chart(active)}>View price chart</button>}
      </div>
      {items.slice(0,limit).map(a=><button key={a.id} className="desk-story" onClick={()=>onRead(a)}>
        <small>{a.src} &middot; {formatTimeAgo(a.date)}</small>{a.title}</button>)}
      {!items.length&&<p>No matching reports in the past {hours} hours.</p>}
      {items.length>limit&&<div className="desk-links"><button onClick={()=>setLimit(limit+4)}>Show more reports</button></div>}
    </div>
  </div>
}
