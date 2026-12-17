import {useMemo,useState,useEffect,lazy,Suspense} from 'react'
import {ArrowLeft,Star,ChevronRight,X,ExternalLink} from 'lucide-react'
import {catalog,questions} from '../../utils/lessons'
import {sourceStats,watchSymbols,hubPath} from '../../utils/editionHub'
import {watchPrices,marketStatus,coins,type Board} from '../../utils/marketStream'
import {matchesSingleRadarTerm} from '../../utils/radar'
import {formatTimeAgo} from '../../utils/formatters'
import {ASSET_DEFINITIONS} from '../../config/assets'
import type {Article} from '../../types'
import type {Alerts} from './PriceAlerts'
const Chart=lazy(()=>import('./PriceHistory').then(m=>({default:m.PriceHistory})))
const symbols=Object.keys(coins)
const names=new Map(ASSET_DEFINITIONS.map(a=>[a.symbol,a.name]))
const coinJourneys: Readonly<Partial<Record<string, {id:string;name:string;lesson:string;lessonLabel:string}>>> = {
  ADA: {id:'cardano',name:'Cardano',lesson:'https://www.publish0x.com/beginning-crypto/the-slow-nerdy-world-changing-blockchain-that-might-actually-xzrqxdg',lessonLabel:'Learn about Cardano'},
  BTC: {id:'bitcoin',name:'Bitcoin',lesson:'https://www.bulbapp.io/p/40bbffad-32b6-48ed-ab31-84711fdb6fda/a-deep-dive-into-the-architecture-and-impact-ofbitcoin',lessonLabel:'How Bitcoin works'},
  SOL: {id:'solana',name:'Solana',lesson:'https://www.publish0x.com/beginning-crypto/bulb-blogging-meets-blockchain-xzqjvdd',lessonLabel:'See Solana in action: BULB'},
}
type Props={view:string,navigate:(view:string)=>void,articles:Article[],onRead:(a:Article)=>void,
  alerts:Alerts,pass:()=>void,pinned:string[],pin:(s:string)=>void}
function useList(key:string,allowed:string[]){
  const [list,set]=useState<string[]>(()=>{try{return watchSymbols(JSON.parse(localStorage.getItem(key)||'[]'),allowed)}catch{return []}})
  const [failed,warn]=useState(false)
  function save(next:string[]){
    set(next)
    try{localStorage.setItem(key,JSON.stringify(next));warn(false)}catch{warn(true)}
  }
  return {list,save,failed}
}
function Reports({items,onRead}:{items:Article[],onRead:Props['onRead']}){
  return <div>{items.length?items.slice(0,6).map(a=><button key={a.id} className="desk-story" onClick={()=>onRead(a)}>
    <small>{a.src} · {formatTimeAgo(a.date)}</small>{a.title}</button>):<p>No matching reports in this edition yet.</p>}</div>
}
function Sources({articles,onRead,pin,pinned}:Props){
  const [query,search]=useState('')
  const [time,tick]=useState(Date.now)
  useEffect(()=>{const id=setInterval(()=>tick(Date.now()),60000);return ()=>clearInterval(id)},[])
  const {rows,total}=useMemo(()=>sourceStats(articles,time),[articles,time])
  const visible=rows.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="hub-metric">{rows.length} publishers · {total} reports</div>
    <p>Share of distinct report links in this edition’s current feed over the past 24 hours. Muted publishers are excluded. This measures publication volume only.</p>
    <input type="search" value={query} onChange={e=>search(e.target.value)} aria-label="Find a publisher" placeholder="Find a publisher"/>
    {visible.map(({name,items,share})=><details className="publisher-row" key={name}>
      <summary><strong>{name}</strong><i><b style={{width:100*share+'%'}}/></i><span>{items.length} · {(100*share).toFixed(1)}%</span></summary>
      <div className="desk-tools"><button onClick={()=>pin(name)}>{pinned.some(s=>s.toLowerCase()===name.toLowerCase())?'Unpin':'Pin'} publisher</button>
      <span>Latest report {formatTimeAgo(items[0].date)}</span></div>
      <Reports items={items} onRead={onRead}/></details>)}
    {!visible.length&&<p>No recent publishers match.</p>}
  </>
}
function Learn({view,navigate,onRead,articles,pass}:Props){
  const {list,save,failed}=useList('hattys_lessons_v1',Object.keys(questions))
  const [answer,choose]=useState('')
  const index=catalog.findIndex(([topic])=>view==='learn:'+topic)
  const lesson=catalog[index]
  const progress=<><progress max={catalog.length} value={list.length} aria-label="Lessons completed"/> {list.length} of {catalog.length} completed
    {failed&&<p>Progress is temporary because browser storage is unavailable.</p>}</>
  if(!lesson)return <>{progress}<div className="lesson-grid">{catalog.map(([topic,title],i)=>
    <a className="lesson" key={topic} href={hubPath(location.href,'learn:'+topic)} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();navigate('learn:'+topic)}}}>
      <small>{list.includes(topic)?'✓ Completed':String(i+1).padStart(2,'0')} · {topic}</small><strong>{title}</strong><ChevronRight size={17}/></a>)}</div></>
  const [topic,title,body,pattern]=lesson
  const [prompt,a,b,correct]=questions[topic]
  return <div className="lesson-body">{progress}<h3>{title}</h3><p>{body}</p>
    <div className="quiz"><strong>{prompt}</strong><div className="desk-tools">{[a,b].map(option=>
      <button key={option} aria-pressed={answer===option} onClick={()=>{
        choose(option)
        if(option===correct){pass();if(!list.includes(topic))save([...list,topic])}
      }}>{option}</button>)}</div>
      <span role="status">{answer&&(answer===correct?'Correct! Daily lesson complete.':'Review the explanation and try again.')}</span>
    </div>
    <div className="desk-tools"><button onClick={()=>{choose('');navigate(index+1<catalog.length?'learn:'+catalog[index+1][0]:'learn')}}>{index+1<catalog.length?'Next lesson →':'All lessons'}</button></div>
    <h4>{topic} in this edition</h4>
    <Reports items={articles.filter(a=>pattern.test(a.title+' '+(a.snippet||'')))} onRead={onRead}/>
  </div>
}
function Markets({view,navigate,articles,onRead,alerts}:Props){
  const [board,quotes]=useState<Board>({})
  const [only,filter]=useState(false)
  const [now,tick]=useState(Date.now)
  useEffect(()=>{const off=watchPrices(quotes);const timer=setInterval(()=>tick(Date.now()),5000);return ()=>{off();clearInterval(timer)}},[])
  const {list,save,failed}=useList('hattys_market_stars_v1',symbols)
  const coin=view.split(':')[1]
  const journey=Object.prototype.hasOwnProperty.call(coinJourneys,coin)?coinJourneys[coin]:undefined
  const toggle=(s:string)=>save(list.includes(s)?list.filter(x=>x!==s):[...list,s])
  const rows=coin?[coin]:only?list:[...list,...symbols.filter(s=>!list.includes(s))]
  const matches=useMemo(()=>coin?articles.filter(a=>matchesSingleRadarTerm(a,coin)):[],[coin,articles])
  return <>
    {!coin&&<><div className="desk-tools"><button aria-pressed={!only} onClick={()=>filter(false)}>All markets</button>
      <button aria-pressed={only} onClick={()=>filter(true)}>My stars ({list.length})</button></div>
      <p>Star coins to put them first. Select a coin for charts, price alerts and coverage. Changes stay in this browser and leave My Desk alerts alone.</p></>}
    {failed&&<p>Watchlist changes are temporary because browser storage is unavailable.</p>}
    {!rows.length&&<p>Open All markets and star a coin to start your list.</p>}
    <div className={coin?'coin-detail':'market-grid'}>{rows.map(s=>{
      const q=board[s],status=marketStatus(q,now),valid=q&&status!=='Stale'
      const change=valid?q.change:undefined
      return <div className="coin-cell" key={s}>
        <button aria-label={(list.includes(s)?'Unstar ':'Star ')+s} aria-pressed={list.includes(s)} onClick={()=>toggle(s)}><Star size={17} fill={list.includes(s)?'currentColor':'none'}/></button>
        <a href={hubPath(location.href,'coin:'+s)} onClick={e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();navigate('coin:'+s)}}}>
          <small>{names.get(s)} · {s}</small>
          <strong>{valid?q.price.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:q.price<1?6:2}):'—'}</strong>
          <span className={change===undefined?'':change<0?'down':'up'}>{change===undefined?'':(change>0?'+':'')+change.toFixed(2)+'% · 24h '}</span>
          <small>{status}{coin&&q?' · '+q.source+' · '+new Date(q.at).toLocaleTimeString():''}</small>
        </a>
      </div>
    })}</div>
    {journey&&<nav aria-label={'Explore '+journey.name} className="mt-3 flex flex-wrap gap-2">
      <a className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--ink)] hover:border-[var(--highlight)]"
        href={'https://token-tokens.org/?coin='+journey.id+'&tab=chart'}>Explore the {coin} chart <ExternalLink className="ml-1.5" size={13} aria-hidden="true"/></a>
      <a className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--ink)] hover:border-[var(--highlight)]"
        href={journey.lesson}>{journey.lessonLabel} <ExternalLink className="ml-1.5" size={13} aria-hidden="true"/></a>
    </nav>}
    {coin&&<><h3>{coin} in the news</h3><Reports items={matches} onRead={onRead}/>
      <h3>Price history &amp; alerts</h3><Suspense fallback={<p>Loading chart…</p>}><Chart fixed key={coin} terms={[coin]} alerts={alerts} articles={articles} onRead={onRead}/></Suspense></>}
  </>
}
export default function EditionHub(props:Props){
  const {view,navigate}=props
  const [section,id]=view.split(':')
  const title=section==='learn'?'Learn With Hatty':section==='sources'?'Source breakdown':id?names.get(id)+' · '+id:'Market watchlist'
  return <section className="edition-hub daily-desk" aria-label={title}>
    <div className="hub-heading">
      {id&&<button aria-label={section==='learn'?'All lessons':'All markets'} onClick={()=>navigate(section==='learn'?'learn':'markets')}><ArrowLeft size={18}/></button>}
      <h2>{title}</h2><button aria-label="Share this view" onClick={async()=>{
        try{if(navigator.share)await navigator.share({title,url:location.href})
        else window.prompt('Copy this link',location.href)}
        catch(e){if((e as Error).name!=='AbortError')window.prompt('Copy this link',location.href)}
      }}>Share</button><button aria-label="Close panel" onClick={()=>navigate('')}><X size={18}/></button>
    </div>
    {section==='learn'?<Learn {...props}/>:section==='sources'?<Sources {...props}/>:<Markets {...props}/>}
  </section>
}
