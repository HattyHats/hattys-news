import type {Article} from '../types'
export function watchSymbols(input:unknown,symbols:string[]){
  return Array.isArray(input)?[...new Set<string>(input.filter(s=>symbols.includes(s)))]:[]
}
export function sourceStats(reports:Article[],now:number){
  const groups=new Map<string,Article[]>()
  const seen=new Set<string>()
  for(const a of reports){
    if(!(+a.date<=now&&+a.date>now-86400000)||seen.has(a.link||a.id))continue
    seen.add(a.link||a.id)
    if(!groups.has(a.src))groups.set(a.src,[])
    groups.get(a.src)!.push(a)
  }
  const rows=[...groups].map(([name,items])=>({name,items:items.sort((a,b)=>+b.date- +a.date),share:items.length/seen.size}))
  return {total:seen.size,rows:rows.sort((a,b)=>b.items.length-a.items.length||a.name.localeCompare(b.name))}
}
export function readHub(search:string,symbols:string[],topics:string[],crypto:boolean){
  const p=new URLSearchParams(search)
  const symbol=(p.get('coin')||'').toUpperCase()
  const topic=p.get('lesson')||''
  if(crypto&&symbols.includes(symbol))return 'coin:'+symbol
  if(topics.includes(topic))return 'learn:'+topic
  const hub=p.get('desk')
  return hub==='sources'||hub==='learn'||(crypto&&hub==='markets')?hub:''
}
export function hubPath(base:string,view:string){
  const url=new URL(base)
  for(const key of ['coin','lesson','desk','story','q','source','page'])url.searchParams.delete(key)
  const [name,detail]=view.split(':')
  if(name)url.searchParams.set(detail?(name==='coin'?'coin':'lesson'):'desk',detail||name)
  return url.href
}
