import {useState,lazy,Suspense} from 'react'
import {Sunrise,BookOpen,Globe2,ChartNoAxesCombined,ChevronRight,Star,Newspaper} from 'lucide-react'
import type {Article,AppMode,FearGreedData} from '../../types'
import {formatTimeAgo} from '../../utils/formatters'
import type {selectBrief} from '../../utils/frontDesk'
import './frontDesk.css'

const SourceBrief=lazy(()=>import('./SourceBrief'))
type Props={navigate:(view:string)=>void,mode:AppMode,now:number,picks:ReturnType<typeof selectBrief>,articles:Article[],sentiment:FearGreedData|null,
  onRead:(a:Article)=>void,openSentiment:()=>void,openMap:()=>void,customize:()=>void,showTrends:()=>void}

export function FrontDesk({navigate,mode,now,picks,articles,sentiment,onRead,openSentiment,openMap,customize,showTrends}:Props){
  const [view,set]=useState('')
  const personal=picks.filter(s=>s.personal).length
  const hour=new Date(now).getHours()
  const usePanel=(action:()=>void)=>{set('');action()}
  const old=sentiment&&now-Number(sentiment.timestamp)*1000>36*3600000
  return <div className="front-desk">
    <div className={"front-band hub-band "+mode}>
      <button onClick={()=>set(view==='brief'?'':'brief')} aria-expanded={view==='brief'}>
        <Sunrise/><span><small>{personal?personal+' from My Desk':picks.length+' top stories'}</small>{hour<12?'Morning':hour<18?'Afternoon':'Evening'} brief</span><ChevronRight/></button>
      {mode==='crypto'?<button onClick={openSentiment}><ChartNoAxesCombined/><span><small>Fear &amp; Greed</small>
        {sentiment?(old?'Dated · ': '')+sentiment.value+' / 100':'View index'}</span></button>:
        <button onClick={()=>usePanel(openMap)}><Globe2/><span><small>Last hour</small>Breaking map</span></button>}
      {mode==='crypto'&&<button onClick={()=>navigate('markets')}><Star/><span><small>20 coins</small>Watchlist</span></button>}
      <button onClick={()=>navigate('sources')}><Newspaper/><span><small>Coverage</small>Sources</span></button>
      <button onClick={()=>navigate('learn')}><BookOpen/><span><small>Learning center</small>Learn With Hatty</span></button>
    </div>
    {view&&<div className="front-inner">
      <details open className="daily-summary"><summary>Daily summary &amp; sources</summary><Suspense fallback={<p>Preparing highlights…</p>}><SourceBrief key={picks.map(s=>s.article.id).join()} rows={picks.map(s=>s.article)} daily/></Suspense></details>
        <div className="personal-row"><h3>Your last 24 hours</h3><button onClick={()=>usePanel(customize)}>Choose topics →</button></div>
        <p>My Desk matches first, then recent coverage from a mix of publishers.</p>
        {picks.map(({article:a,count,personal},i)=><button key={a.id} className="front-pick" onClick={()=>onRead(a)}>
          <b>0{i+1}</b><span><small>{personal?'My Desk · ':''}{a.src} · {formatTimeAgo(a.date)}{count>1?' · '+count+' sources':''}</small>{a.title}</span></button>)}
        {!picks.length&&<p>No recent stories in this edition.</p>}
        <button onClick={()=>usePanel(showTrends)}>Explore seven-day trends →</button>
    </div>}
  </div>
}
