import {useEffect,useState} from 'react'
import {coins,watchPrices,marketStatus,type Board} from '../../utils/marketStream'
import {validHolding,valuation,type Holding} from '../../utils/editionPrefs'
const key='hattys_holdings_v1'
const symbols=Object.keys(coins)
const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:Math.abs(n)<1?8:2})
function load(){
  try {
    const data=JSON.parse(localStorage.getItem(key)||'[]')
    if(Array.isArray(data)) return data.filter((r,i)=>validHolding(r,symbols)&&data.findIndex(v=>v?.symbol===r.symbol)===i) as Holding[]
  } catch {}
  return []
}
export default function Portfolio(){
  const [rows,setRows]=useState(load)
  const [symbol,select]=useState('BTC')
  const [board,setBoard]=useState<Board>({})
  const [now,setNow]=useState(Date.now)
  const [removing,setRemoving]=useState('')
  const [message,report]=useState('')
  const [hidden,hide]=useState(()=>{try{return localStorage.getItem(key+'_hide')==='1'}catch{return false}})
  useEffect(()=>{
    const off=watchPrices(b=>{setBoard({...b});setNow(Date.now())})
    const timer=setInterval(()=>setNow(Date.now()),5000)
    return ()=>{off();clearInterval(timer)}
  },[])
  const current=rows.find(r=>r.symbol===symbol)
  const {total,values,complete}=valuation(rows,board,now)
  function save(next:Holding[],notice:string){
    try{localStorage.setItem(key,JSON.stringify(next));setRows(next);report(notice)}
    catch{report('Browser storage unavailable. Changes could not be saved.')}
  }
  return <section className="personal portfolio" aria-label="Crypto portfolio">
    <div className="personal-row">
      <div><small>{complete?'Portfolio value':'Partial value'} · USD</small>
      <h3>{hidden?'••••••':!rows.length?'Your first holding':values.every(v=>v===null)?'Waiting for quotes':usd(total)}</h3></div>
      <button onClick={()=>{setRemoving('');hide(!hidden);try{localStorage.setItem(key+'_hide',hidden?'0':'1')}catch{}}}>{hidden?'Show balances':'Hide balances'}</button>
    </div>
    <p>Saved in this browser. No wallet connection. Clearing site data removes holdings.</p>
    {!complete&&<p>Unavailable and stale prices are excluded from the total and weights.</p>}
    {rows.map((r,i)=>{
      const value=values[i], q=board[r.symbol], weight=value!==null&&total?value/total*100:0
      const gain=value!==null&&r.cost!==undefined?value-r.cost*r.units:null
      return <div className="position" key={r.symbol}>
        <div><strong>{r.symbol}</strong> {!hidden&&r.units}<p>{marketStatus(q,now)} {value!==null&&usd(q.price)}</p></div>
        {!hidden&&<div>{value!==null?usd(value)+' · '+weight.toFixed(1)+'%':'—'}
          {gain!==null&&<p className={gain<0?'text-rose-500':'text-emerald-500'}>Est. {gain<0?'loss':'gain'} {usd(Math.abs(gain))}</p>}
          <div className="weight"><div style={{width:weight+'%'}}/></div></div>}
        {!hidden&&<div><button onClick={()=>{select(r.symbol);report('Editing '+r.symbol)}}>Edit</button> {removing===r.symbol?<><button onClick={()=>{save(rows.filter(v=>v!==r),r.symbol+' removed');setRemoving('')}}>Confirm removal</button> <button onClick={()=>setRemoving('')}>Cancel</button></>:<button aria-label={'Remove '+r.symbol} onClick={()=>setRemoving(r.symbol)}>Remove</button>}</div>}
      </div>
    })}
    {!hidden&&<form key={JSON.stringify(current)||symbol} onSubmit={e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget)
      const row={symbol,units:Number(data.get('units')),cost:data.get('cost')?Number(data.get('cost')):undefined}
      if(!validHolding(row,symbols)) return report('Enter a positive quantity and a nonnegative cost, each up to 10¹⁵.')
      save(current?rows.map(v=>v===current?row:v):[...rows,row],symbol+' saved')
    }}>
      <label>Asset<select value={symbol} onChange={e=>{select(e.target.value);report('')}}>{symbols.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Quantity<input name="units" type="number" inputMode="decimal" min="0" step="any" placeholder="0.00" required defaultValue={current?.units}/></label>
      <label>Avg. cost per coin ($)<input name="cost" type="number" inputMode="decimal" step="any" min="0" placeholder="Optional" defaultValue={current?.cost}/></label>
      <button type="submit">{current?'Update':'Add'} {symbol}</button>
    </form>}
    <p role="status">{message}</p>
  </section>
}
