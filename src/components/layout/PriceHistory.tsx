import {PriceAlerts,type Alerts} from './PriceAlerts';
import {largestMove} from '../../utils/insights';
import { useState, useEffect, useMemo } from 'react';
import { coins } from '../../utils/marketStream';
import { parseCandles } from '../../utils/dailyDesk';
import { matchesSingleRadarTerm } from '../../utils/radar';
import {markers} from '../../utils/readerGoals';
import type { Article } from '../../types';

const interval = 900000;
const stamp = (t:number)=>new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const money = (p:number)=>p.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:p<1?5:2});
type Props = {fixed?:boolean,alerts:Alerts,articles:Article[], onRead:(a:Article)=>void, terms:string[]};
export function PriceHistory({fixed,alerts,articles,onRead,terms}:Props){
  const [symbol,choose]=useState(terms.map(t=>t.toUpperCase()).find(t=>Object.hasOwn(coins,t)) || 'BTC');
  const [series,setSeries]=useState<number[][] | null>(null);
  const [selectedAt,setSelectedAt]=useState<number | null>(null);
  const [waiting,setWaiting]=useState(false);
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      setWaiting(true);
      try {
        const result=await fetch('https://api.exchange.coinbase.com/products/'+symbol+'-USD/candles?granularity=900',
          {signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if(!result.ok)throw Error();
        const points=parseCandles(await result.json(),Date.now(),interval);
        if(points.length<2)throw new Error('Not enough closed candles');
        if(!controller.signal.aborted){
          setSeries(points);
          setSelectedAt(prior=>prior!==null&&points.some(([t])=>t===prior)?prior:null);
          setFailed(false);
        }
      }catch{
        if(!controller.signal.aborted){
          // A transient refresh failure must not erase a known chart or assign it to a different coin.
          setSeries(prior=>prior?.filter(([at])=>at>Date.now()-86400000)??[]);
          setFailed(true);
        }
      }finally{
        if(!controller.signal.aborted)setWaiting(false);
      }
    }
    void load();
    const timer=setInterval(load, 300000);
    return ()=>{controller.abort();clearInterval(timer)};
  },[symbol,retry]);
  const points=series || [];
  const move=largestMove(points);
  const values=points.map(p=>p[1]);
  const low=Math.min(...values),high=Math.max(...values);
  const first=points[0]?.[0],last=points.at(-1)?.[0];
  const index=selectedAt===null?-1:points.findIndex(([at])=>at===selectedAt);
  const selected=index<0?points.length-1:index;
  const select=(i:number|null)=>setSelectedAt(i===null?null:points[i]?.[0]??null);
  const x=(i:number)=>600*(points[i][0]-first)/(last-first);
  const y=(i:number)=>high===low?80:150-140*(values[i]-low)/(high-low);
  const stories=useMemo(()=>articles.filter(a=>+a.date>=Date.now()-86400000 && +a.date<=Date.now() &&
    matchesSingleRadarTerm(a,symbol)),[articles,symbol,series]);
  const bins=useMemo(()=>markers(series||[],stories,interval),[series,stories])
  const [overlay,toggle]=useState(true)
  const anchor=index<0?Date.now():points[selected]?.[0] || Date.now();
  const group=overlay&&index>=0?bins.find(([i])=>i===index)?.[1]:undefined
  const nearby=group||[...stories].sort((a,b)=>Math.abs(+a.date-anchor)-Math.abs(+b.date-anchor)).slice(0,3);
  return <div>
    {!fixed&&<div className="desk-tools">{Object.keys(coins).map(key=><button key={key} aria-pressed={symbol===key}
      onClick={()=>{if(key!==symbol){choose(key);setSeries(null);setFailed(false);select(null)}}}>{key}</button>)}</div>}
    <PriceAlerts key={symbol} symbol={symbol} alerts={alerts}/>
    <div className="desk-split">
      <div>
        {!series?<p role="status">Loading Coinbase history...</p>:points.length<2?
          <p role="status">{waiting?'Loading Coinbase history…':'Price history unavailable.'} {!waiting&&<button onClick={()=>setRetry(n=>n+1)}>Retry chart</button>}</p>:
          <>
            {failed&&<p role="status">Couldn’t refresh Coinbase history. Showing the last available chart. <button disabled={waiting} onClick={()=>setRetry(n=>n+1)}>{waiting?'Retrying…':'Retry chart'}</button></p>}
            <div className="desk-price"><strong>{symbol} {money(values[selected])}</strong>
              <span>{new Date(points[selected][0]).toLocaleDateString(undefined,{month:'short',day:'numeric'})} {stamp(points[selected][0])}</span>
            </div>
            {move&&<button className="market-move" aria-pressed={selected===move.index && index>=0}
              onClick={()=>select(index===move.index?null:move.index)}>
              <span>Largest 15-minute move &middot; {stamp(move.start)} to {stamp(move.end)}</span>
              <b>{move.change>0?'+':''}{move.change.toFixed(2)}%</b>
              <span>{index===move.index?'Return to latest':'See nearby news'} &rarr;</span>
            </button>}
            <div className="desk-tools"><button aria-pressed={overlay} onClick={()=>toggle(!overlay)}>News markers · {bins.length}</button>
              {index>=0&&<button onClick={()=>select(null)}>Latest</button>}</div>
            <div className="desk-plot">
              <svg viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label={symbol+' USD, low '+money(low)+', high '+money(high)}>
                {[10,80,150].map(h=><path key={h} d={'M0 '+h+'H600'} stroke="var(--border)" strokeDasharray="4 4"/>)}
                {move&&<rect x={x(move.index-1)} y={0} height={160} width={x(move.index)-x(move.index-1)} fill="var(--highlight)" opacity=".25"/>}
                <path d={points.map(([t],i)=>(!i||t-points[i-1][0]>interval?'M':'L')+x(i)+' '+y(i)).join(' ')}
                  stroke="var(--highlight)" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none"/>
                {overlay&&bins.map(([i,rows])=><circle key={i} cx={x(i)} cy={y(i)} r={Math.min(9,4+rows.length)} fill="#ffbf55" stroke="#172133" strokeWidth="1.5"/>)}
                <path d={'M'+x(selected)+' 0v160'} stroke="var(--ink-muted)"/>
                <circle cx={x(selected)} cy={y(selected)} r="5" fill="var(--ink)"/>
              </svg>
              <input aria-label="Explore price and nearby news" type="range" min="0" max={points.length-1} value={selected}
                aria-valuetext={stamp(points[selected][0])+' '+money(values[selected])} onChange={e=>select(+e.target.value)}/>
            </div>
            <div className="desk-price"><span>{stamp(first)}</span><span>Drag to explore</span><span>{stamp(last)}</span></div>
            {overlay&&bins.length>0&&<div className="event-strip" aria-label="News by 15-minute close">
              {bins.map(([i,rows])=><button key={i} title={rows[0].title} aria-pressed={index===i} onClick={()=>select(i)}>{stamp(points[i][0])} · {rows.length}</button>)}
            </div>}
            <p>Coinbase / USD &middot; 15-minute closes &middot; Past 24 hours</p>
          </>}
      </div>
      <div><h3>{index<0?'Latest '+symbol+' coverage':group?'Reports in this interval':'Closest reports by time'}</h3>
        {nearby.map(a=><button className="desk-story" key={a.id} onClick={()=>onRead(a)}>
          <small>{index>=0&&<b>{Math.round(Math.abs(+a.date-anchor)/60000)} min {+a.date<anchor?'before':'after'} &middot; </b>}{a.src} &middot; {stamp(+a.date)} {+a.date<new Date().setHours(0,0,0,0)?'yesterday':''}</small>{a.title}</button>)}
        {!nearby.length&&<p>No matching coverage in the last day.</p>}
        <p>Publication times alone cannot explain a price move.</p>
      </div>
    </div>
  </div>
}
