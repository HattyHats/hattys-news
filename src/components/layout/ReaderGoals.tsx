import {useEffect,useState,useCallback} from 'react'
import {Award,Download,Bookmark} from 'lucide-react'
import {localDay,today,advance,complete,type Goals} from '../../utils/readerGoals'
import type {Article} from '../../types'
import './readerGoals.css'
const key='hattys_daily_goals_v1'
function load(){
  const day=localDay(new Date())
  try{return today(day,JSON.parse(localStorage.getItem(key)||'null'))}catch{return today(day)}
}
export function useGoals(){
  const [goals,set]=useState(load)
  const [temporary,warn]=useState(false)
  useEffect(()=>{
    const sync=()=>set(prev=>prev.day===localDay(new Date())?prev:today(localDay(new Date()),prev))
    const timer=setInterval(sync,30000)
    const storage=(e:StorageEvent)=>{if(e.key===key)set(load())}
    window.addEventListener('storage',storage)
    return ()=>{clearInterval(timer);window.removeEventListener('storage',storage)}
  },[])
  const credit=useCallback((item:Article|'lesson')=>{
    set(g=>advance(today(localDay(new Date()),g),item))
  },[])
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(goals));warn(false)}catch{warn(true)}},[goals])
  return {goals,credit,temporary}
}
export function ReaderGoals({goals:g,temporary,saved,install,installed,openSaved}:{goals:Goals,temporary:boolean,saved:number,install:()=>void,installed:boolean,openSaved:()=>void}){
  const [online,set]=useState(navigator.onLine)
  useEffect(()=>{
    const update=()=>set(navigator.onLine)
    window.addEventListener('offline',update);window.addEventListener('online',update)
    return ()=>{window.removeEventListener('offline',update);window.removeEventListener('online',update)}
  },[])
  const steps=[['Open three stories',Math.min(g.ids.length,3),3],['Explore two publishers',Math.min(g.sources.length,2),2],['Pass a Learn With Hatty quiz',Number(g.lesson),1]] as const
  return <div className="reader-tools">
    <details>
      <summary><Award size={16}/>{complete(g)?'Daily challenge complete':'Daily challenge'} · {steps.filter(([,n,max])=>n===max).length}/3</summary>
      <div className="goals-box">
        <strong>{g.wins>=7?'News regular':g.wins?'Daily explorer':'Earn your first badge'} · {g.wins} days completed</strong>
        {steps.map(([label,n,max])=><div key={label}>{label}<progress max={max} value={n} aria-label={label}/><b>{n}/{max}</b></div>)}
        <p>Resets at local midnight. Complete one day for Daily explorer and seven for News regular. {temporary?'Progress is temporary.':'Progress stays in this browser.'}</p>
      </div>
    </details>
    <button onClick={openSaved}><Bookmark size={14}/>{online?'Saved':'Offline · Saved'} ({saved})</button>
    {!installed&&<button onClick={install}><Download size={14}/>Install</button>}
    {!online&&<p role="status">Offline · Saved headlines and feed excerpts are available. Links and live updates need a connection.</p>}
  </div>
}
