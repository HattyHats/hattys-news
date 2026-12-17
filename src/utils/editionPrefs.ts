export const rails = ['Latest wire','The brief','Markets']
export type Prefs = { order:string[], quiet:boolean, start:number, end:number, gap:number }
export function preferences(value?:Partial<Prefs> | null):Prefs {
  const order=value?.order
  const hour=(n:unknown,fallback:number)=>typeof n==='number' && Number.isInteger(n) && n>=0 && n<24?n:fallback
  return {
    order:Array.isArray(order)&&order.length===3&&rails.every(k=>order.includes(k))?order:[...rails],
    quiet:value?.quiet===true, start:hour(value?.start,22), end:hour(value?.end,7),
    gap:[15,30,60].includes(value?.gap??0)?value!.gap!:0
  }
}
export function canNotify(p:Prefs, now:Date,last:number){
  const h=now.getHours()
  const quiet=p.start===p.end || (p.start<p.end?h>=p.start&&h<p.end:h>=p.start||h<p.end)
  return !(p.quiet&&quiet) && (!last || now.getTime()-last>=p.gap*60000)
}
export type Holding={symbol:string,units:number,cost?:number}
export function validHolding(row:Holding, symbols:string[]){
  const valid=(n:number)=>Number.isFinite(n)&&n>0&&n<=1e15
  return !!row && symbols.includes(row.symbol)&&valid(row.units)&&(row.cost===undefined||row.cost===0||valid(row.cost))
}
export function valuation(rows:Holding[],quotes:Record<string,{price:number,at:number}>,now:number){
  const values=rows.map(r=>{
    const q=quotes[r.symbol]
    return q && now-q.at<=90000 && q.price>0 && Number.isFinite(q.price) ? q.price*r.units : null
  })
  const total=values.reduce<number>((s,v)=>s+(v??0),0)
  return {values,total,complete:values.every(v=>v!==null)}
}
