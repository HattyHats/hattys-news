import {useEffect,useState} from 'react';
import {applyQuotes,type AlertRule} from '../../utils/insights';
import {coins,watchPrices} from '../../utils/marketStream';
const key='hattys-price-alerts-v1';
const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:8});
function load():AlertRule[]{
  try{return JSON.parse(localStorage.getItem(key)||'[]').filter((r:AlertRule)=>
    r&&Object.hasOwn(coins,r.symbol)&&['above','below'].includes(r.side)&&Number.isFinite(r.target)&&r.target>0&&
    Number.isFinite(r.created)&&typeof r.id==='string').slice(0,24)}catch{return []}
}
export function usePriceAlerts(){
  const [rules,set]=useState(load);
  const [saved,save]=useState(true);
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(rules));save(true)}catch{save(false)}},[rules]);
  const watching=rules.some(r=>!r.hit);
  useEffect(()=>{
    if(!watching)return;
    return watchPrices(board=>{const now=Date.now();set(old=>applyQuotes(old,board,now))});
  },[watching]);
  return {rules,saved,remove:(id:string)=>set(old=>old.filter(r=>r.id!==id)),
    add:(symbol:string,target:number,side:AlertRule['side'])=>{
      const created=Date.now();
      set(old=>[{id:String(created),symbol,target,side,created},...old].slice(0,24));
    }};
}
export type Alerts=ReturnType<typeof usePriceAlerts>;
export function AlertBanner({alerts}:{alerts:Alerts}){
  const hits=alerts.rules.filter(r=>r.hit);
  if(!hits.length)return null;
  const r=hits[0];
  return <div className="price-hit" role="status">
    <strong>{r.symbol} alert</strong> {usd(r.price!)} at {new Date(r.hit!).toLocaleString()} &middot; {r.side==='above'?'at or above':'at or below'} {usd(r.target)}
    <button onClick={()=>alerts.remove(r.id)}>Dismiss {hits.length>1?'(+'+(hits.length-1)+' more)':''}</button>
  </div>
}
export function PriceAlerts({alerts,symbol}:{alerts:Alerts;symbol:string}){
  const [side,setSide]=useState<AlertRule['side']>('above');
  const [amount,change]=useState('');
  const target=Number(amount);
  const duplicate=alerts.rules.some(r=>r.symbol===symbol&&r.side===side&&r.target===target&&!r.hit);
  return <details className="price-alerts">
    <summary>Price alerts &middot; {alerts.rules.filter(r=>!r.hit).length} active</summary>
    <p>One-time alerts appear here while this tab is active. A new quote already meeting your target will trigger it. {alerts.saved?'Saved in this browser.':'Storage unavailable.'}</p>
    <form onSubmit={e=>{e.preventDefault();if(target>0&&Number.isFinite(target)&&!duplicate&&alerts.rules.length<24){
      alerts.add(symbol,target,side);change('');
    }}}>
      <strong>{symbol}</strong>
      <select aria-label="Alert condition" value={side} onChange={e=>setSide(e.target.value as AlertRule['side'])}>
        <option value="above">At or above</option><option value="below">At or below</option>
      </select>
      <input required type="number" inputMode="decimal" step="any" min="0.00000001" placeholder="USD target" aria-label="USD target" value={amount} onChange={e=>change(e.target.value)}/>
      <button disabled={duplicate||alerts.rules.length>=24||!(target>0)}>{duplicate?'Already set':alerts.rules.length>=24?'Limit reached':'Set alert'}</button>
    </form>
    {alerts.rules.map(r=><div key={r.id}>{r.symbol} {r.side==='above'?'≥':'≤'} {usd(r.target)} {r.hit?' / Reached':''}
      <button onClick={()=>alerts.remove(r.id)}>Remove</button></div>)}
  </details>
}
