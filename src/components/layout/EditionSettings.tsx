import {useState} from 'react'
import {preferences,rails,type Prefs} from '../../utils/editionPrefs'
type Props={prefs:Prefs,update:(p:Prefs)=>void}
export function useEditionSettings(mode:string){
  const [all,setAll]=useState(()=>{
    function read(m:string){
      try{return preferences(JSON.parse(localStorage.getItem('hattys_layout_'+m)||'null'))}catch{return preferences()}
    }
    return {crypto:read('crypto'),world:read('world')} as Record<string,Prefs>
  })
  const [temporary,setTemporary]=useState(false)
  return {prefs:all[mode],temporary,update:(p:Prefs)=>{
    setAll(prev=>({...prev,[mode]:p}))
    try{localStorage.setItem('hattys_layout_'+mode,JSON.stringify(p));setTemporary(false)}catch{setTemporary(true)}
  }}
}
export function RailOrder({prefs,update,temporary}:{temporary:boolean}&Props){
  function move(index:number,delta:number){
    const order=[...prefs.order]
    order.splice(index+delta,0,...order.splice(index,1))
    update({...prefs,order})
  }
  return <div className="personal layout-order">
    <div className="personal-row"><strong>Front page section order</strong><button onClick={()=>update({...prefs,order:[...rails]})}>Reset order</button></div>
    <p>Applies to this edition’s front page when sections are available. {temporary&&'Changes last for this session only.'}</p>
    <div className="personal-row">{prefs.order.map((name,i)=><div key={name}>{i+1}. {name} <button disabled={!i} aria-label={'Move '+name+' up'} onClick={()=>move(i,-1)}>↑</button> <button disabled={i===2} aria-label={'Move '+name+' down'} onClick={()=>move(i,1)}>↓</button></div>)}</div>
  </div>
}
export function AlertSchedule({prefs:p,update,temporary}:Props&{temporary:boolean}){
  return <fieldset className="personal">
    <legend>Edition news alerts</legend>
    <label><input type="checkbox" checked={p.quiet} onChange={e=>update({...p,quiet:e.target.checked})}/> Quiet hours · local time</label>
    {p.quiet&&<div className="personal-row">{(['start','end'] as const).map(k=><label key={k}>{k==='start'?'From':'Until'}
      <select value={p[k]} onChange={e=>update({...p,[k]:Number(e.target.value)})}>{Array.from({length:24},(_,i)=><option key={i} value={i}>{String(i).padStart(2,'0')}:00</option>)}</select></label>)}
      {p.start===p.end&&<p>News alerts paused all day.</p>}</div>}
    <label>Minimum time between alerts<select value={p.gap} onChange={e=>update({...p,gap:Number(e.target.value)})}>{[0,15,30,60].map(n=><option key={n} value={n}>{n?n+' minutes':'No delay'}</option>)}</select></label>
    <p>While this site is open. Price alerts are separate. {temporary&&'Changes last for this session only.'}</p>
  </fieldset>
}
