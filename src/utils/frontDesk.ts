import type {Article,FearGreedData} from '../types'
const day=86400000
export function sentimentHistory(input:unknown,now:number):FearGreedData|null{
  if(!Array.isArray(input))return null
  const days=new Map<number,number>()
  const valid=input.filter(r=>r&&/^\d{1,3}$/.test(String(r.value))&&+r.value<=100&&
    /^\d{10}$/.test(String(r.timestamp))&&r.timestamp*1000<=now&&now-r.timestamp*1000<32*day&&
    typeof r.value_classification==='string').sort((a,b)=>+b.timestamp- +a.timestamp)
  if(!valid.length)return null
  const first=valid[0],end=Math.floor(first.timestamp/86400)
  for(const row of valid){
    const date=Math.floor(row.timestamp/86400)
    if(!days.has(date))days.set(date,+row.value)
  }
  const history=Array.from({length:31},(_,i)=>days.get(end-30+i)??null)
  return {value:String(first.value),timestamp:String(first.timestamp),value_classification:first.value_classification,
    previous_value:history[29]?.toString(),history}
}

export function topicWeek(articles:Article[],pattern:RegExp,now:number){
  const totals=Array<number>(7).fill(0)
  for(const a of articles){
    const age=Math.floor((now- +a.date)/day)
    if(age>=0&&age<7&&pattern.test(a.title+' '+(a.snippet||'')))totals[6-age]++
  }
  return totals
}

type Story={article:Article,count:number,related:Article[]}
export function selectBrief(daily:Story[],mine:Story[],since:number){
  const personal=new Set(mine.map(s=>s.article.id))
  const ranked=[...daily].sort((a,b)=>
    Number(personal.has(b.article.id))-Number(personal.has(a.article.id))||
    Number(+b.article.date>since)-Number(+a.article.date>since)||
    b.count-a.count||+b.article.date- +a.article.date)
  const seen=new Set<string>()
  const picks=ranked.filter(s=>{
    if(seen.has(s.article.src))return false
    seen.add(s.article.src)
    return true
  })
  return [...picks,...ranked.filter(s=>!picks.includes(s))].slice(0,5).map(s=>({...s,personal:personal.has(s.article.id)}))
}
