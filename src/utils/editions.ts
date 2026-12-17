import type { AppMode, Article } from '../types';
const DAY=86400000;
const key=(mode:AppMode)=>'hatty_edition_v1_'+mode;
export function readArchive(mode:AppMode,now=Date.now()):Article[]{
  try {
    const rows=JSON.parse(localStorage.getItem(key(mode))||'[]');
    return rows.filter((a:Article)=>a?.mode===mode && typeof a.title==='string' && typeof a.src==='string' &&
      typeof a.id==='string' && /^https?:\/\//i.test(a.link) && Array.isArray(a.matchedCategories) &&
      +new Date(a.date)>now-7*DAY && +new Date(a.date)<=now)
      .map((a:Article)=>({...a,date:new Date(a.date)}));
  } catch{return []}
}
export function mergeArchive(mode:AppMode,live:Article[],past:Article[],now=Date.now()){
  const ids=new Set<string>(),links=new Set<string>();
  return [...live,...past].filter(a=>{
    if(a.mode!==mode || !(+a.date>now-7*DAY && +a.date<=now) || !/^https?:\/\//i.test(a.link) ||
      ids.has(a.id)||links.has(a.link))return false;
    ids.add(a.id);links.add(a.link);return true;
  }).sort((a,b)=>+b.date- +a.date).slice(0,900);
}
export function storeArchive(mode:AppMode,items:Article[]){
  const compact=items.map(({id,title,src,mode,date,link,primaryCat,matchedCategories,snippet})=>
    ({id,title,src,mode,date,link,primaryCat,matchedCategories,img:'',snippet:snippet?.slice(0,180)}));
  try{localStorage.setItem(key(mode),JSON.stringify(compact));return true}catch{return false}
}
export function tone(title:string){
  const text=title.toLowerCase();
  const up=/\b(gains?|rall(?:y|ies|ied)|surge[ds]?|rises?|rose|wins?|soars?|rebound[s]?|approv(?:al|ed|es)|recover(?:s|y)|growth|breakthrough|ceasefire|peace|optimism)\b/.test(text);
  const down=/\b(drops?|fall[s]?|fell|loss(?:es)?|crash(?:es)?|plunges?|declines?|attack[s]?|war|killed|halt[s]?|hacks?|hacked|crisis|slump[s]?|fraud|fears?|lawsuit[s]?|ban[s]?|cuts?)\b/.test(text);
  return up===down?'mixed':up?'positive':'negative';
}
export function dayStart(now:number,offset=0,hour=0){
  const d=new Date(now);
  return +new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset,hour);
}
export function toneDays(articles:Article[],now:number){
  return Array.from({length:7},(_,i)=>{
    const day=dayStart(now,i-6),end=dayStart(now,i-5);
    const rows=articles.filter(a=>+a.date>=day&&+a.date<end&&+a.date<=now);
    const stats={positive:0,mixed:0,negative:0};
    rows.forEach(a=>stats[tone(a.title)]++);
    return {day,rows,...stats};
  });
}
// Each edition covers one 12-hour window. Before its cutoff it remains in progress.
export function editionWindow(now:number,morning:boolean){
  const hour=morning?6:18;
  const end=dayStart(now,0,hour);
  const start=dayStart(now,0,hour-12);
  const offset=now<start?-1:0;
  return {start:dayStart(now,offset,hour-12),end:dayStart(now,offset,hour)};
}
