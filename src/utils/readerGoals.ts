import type {Article} from '../types'
export function isTech(a:Article){
  return a.primaryCat==='tech'||a.matchedCategories?.includes('tech')||
    /\b(artificial intelligence|ai|openai|anthropic|chatgpt|deepmind|robotics|semiconductors?|cybersecurity|software|quantum computing|data centers?|machine learning|nvidia)\b/i.test(a.title+' '+(a.snippet||''))
}
export function markers(points:number[][],reports:Article[],interval:number){
  const bins=new Map<number,Article[]>()
  for(const a of reports){
    const i=points.findIndex(([t])=>t>=+a.date)
    if(i<0||points[i][0]- +a.date>=interval)continue
    if(!bins.has(i))bins.set(i,[])
    bins.get(i)!.push(a)
  }
  return [...bins].sort(([a],[b])=>a-b)
}
export function localDay(date:Date){
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')
}
export type Goals={day:string,ids:string[],sources:string[],lesson:boolean,wins:number}
export function today(day:string,data?:Goals):Goals{
  const valid=data?.day===day
  const clean=(list:unknown)=>Array.isArray(list)?[...new Set(list.filter(v=>typeof v==='string'))].slice(0,100):[]
  return {day,ids:valid?clean(data.ids):[],sources:valid?clean(data.sources):[],lesson:valid&&data.lesson===true,
    wins:data&&Number.isSafeInteger(data.wins)&&data.wins>0?data.wins:0}
}
export function complete(g:Goals){return g.ids.length>=3&&g.sources.length>=2&&g.lesson}
export function advance(g:Goals,item:Article|'lesson'){
  if(complete(g))return g
  const next=item==='lesson'?{...g,lesson:true}:{...g,ids:[...new Set([...g.ids,item.id])],sources:[...new Set([...g.sources,item.src])]}
  if(complete(next))next.wins++
  return next
}
