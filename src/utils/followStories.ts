import type { Article } from '../types';

export type Following = { root:Article; started:number; seen:number; updates:Article[] };
const storageKey='hattys_followed_v1';
export function readFollowing():Following[] {
  try {
    const revive=(a:Article)=>({...a,date:new Date(a.date)});
    return JSON.parse(localStorage.getItem(storageKey)||'[]').slice(0,30).map((f:Following)=>({
      ...f,root:revive(f.root),updates:f.updates.map(revive)
    }));
  } catch {return []}
}
export function writeFollowing(items:Following[]) {
  try {localStorage.setItem(storageKey,JSON.stringify(items));return true} catch{return false}
}
export function snapshot(a:Article):Article {
  const {id,title,src,link,mode,primaryCat,matchedCategories,date}=a;
  return {id,title,src,link,mode,primaryCat,matchedCategories,date,img:'',snippet:a.snippet?.slice(0,350)};
}
const generic = new Set('about across after ahead against amid among another before being could during first following from global higher into latest more news over prices says should since their these they this today under update what when where which will with world would market crypto bitcoin ethereum'.split(' '));
function terms(title:string){
  return new Set((title.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[]).filter(w=>!generic.has(w)));
}
export function relatedReport(a:Article,b:Article){
  if(a.mode!==b.mode||a.id===b.id||a.link===b.link||a.title===b.title)return false;
  const x=terms(a.title),y=terms(b.title);
  const common=[...x].filter(w=>y.has(w)).length;
  return common>=3 && common/Math.min(x.size,y.size)>=0.45;
}
export function addUpdates(follows:Following[],articles:Article[],now=Date.now()) {
  let changed=false;
  const next=follows.map(f=>{
    const cutoff=f.updates.length>=8 ? f.updates[7].date.getTime() : f.started;
    const known=new Set(f.updates.map(a=>a.link));
    const fresh=articles.filter(a=>{
      const t=a.date.getTime();
      if(!(t>cutoff && t<=now) || !a.link || a.link==='#'||known.has(a.link)||!relatedReport(f.root,a))return false;
      known.add(a.link);
      return true;
    });
    if(!fresh.length)return f;
    changed=true;
    return {...f,updates:[...fresh.map(snapshot),...f.updates].sort((a,b)=>b.date.getTime()-a.date.getTime()).slice(0,8)};
  });
  return changed?next:follows;
}
