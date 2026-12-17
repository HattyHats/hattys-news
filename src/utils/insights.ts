import type {Article} from '../types';
import type {Board} from './marketStream';

export type AlertRule={id:string;symbol:string;target:number;side:'above'|'below';created:number;hit?:number;price?:number};
export function applyQuotes(rules:AlertRule[],quotes:Board,now:number){
  let changed=false;
  const next=rules.map(rule=>{
    const q=quotes[rule.symbol];
    if(rule.hit||!q||!(q.price>0&&Number.isFinite(q.price)&&q.at>=rule.created&&q.at<=now+30000&&now-q.at<=90000))return rule;
    if(rule.side==='above'?q.price<rule.target:q.price>rule.target)return rule;
    changed=true;
    return {...rule,hit:now,price:q.price};
  });
  return changed?next:rules;
}

export function largestMove(points:number[][]){
  let best:{start:number;end:number;change:number;index:number}|undefined;
  for(let i=1;i<points.length;i++){
    const [start,price]=points[i-1], [end,next]=points[i];
    if(end-start!==900000 || !(price>0&&next>0))continue;
    const change=(next/price-1)*100;
    if(!best||Math.abs(change)>Math.abs(best.change))best={start,end,change,index:i};
  }
  return best;
}

export function topicActivity(articles:Article[],definitions:{label:string;regex:RegExp}[],now:number,minutes:number){
  const cutoff=now-minutes*60000;
  const recent=articles.filter(a=>+a.date<=now&&+a.date>cutoff-minutes*60000);
  return definitions.map(({label,regex})=>{
    const matches=recent.filter(a=>regex.test(a.title+' '+(a.snippet||'')));
    const rows=matches.filter(a=>+a.date>cutoff).sort((a,b)=>+b.date- +a.date);
    const previous=matches.length-rows.length;
    return {label,previous,rows,sources:new Set(rows.map(a=>a.src)).size,delta:rows.length-previous};
  }).filter(t=>t.rows.length).sort((a,b)=>b.delta-a.delta||b.sources-a.sources||b.rows.length-a.rows.length);
}

// Rank excerpts by similarity to other sentences in the same group of articles.
export function highlights(rows:Article[]){
  const candidates=rows.slice(0,32).map(a=>{
    let clean=(a.snippet||'').replace(/^[\s\u25b6\u25ba\u2022]+/u,'').trim();
    for(const prefix of [a.src,a.title]){
      if(prefix&&clean.toLowerCase().startsWith(prefix.toLowerCase()+' '))clean=clean.slice(prefix.length).trim();
    }
    const sentence=clean.replace(/\s+/g,' ').trim().split(/(?<=[.!?])\s+(?=[A-Z])/)[0];
    const text=sentence.length>=45&&sentence.length<=260&&!/(?:\.\.\.|\u2026)$/.test(sentence)?sentence:a.title;
    const words=new Set((a.title+' '+text).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[]);
    return {a,text,words};
  });
  const edges=candidates.map((x,i)=>candidates.map((y,j)=>i===j?0:
    [...x.words].filter(w=>y.words.has(w)).length/Math.sqrt(Math.max(1,x.words.size*y.words.size))));
  const weights=edges.map(row=>row.reduce((s,v)=>s+v,0)||1);
  let rank=candidates.map(()=>1);
  for(let step=0;step<8;step++)
    rank=rank.map((_,i)=>0.15+0.85*edges[i].reduce((s,v,j)=>s+v*rank[j]/weights[j],0));
  const chosen:number[]=[];
  const ordered=candidates.map((_,i)=>i).sort((i,j)=>rank[j]-rank[i]);
  for(const unique of [true,false]){
    for(const i of ordered){
      if(chosen.some(j=>i===j||edges[i][j]>=0.55||candidates[i].a.title===candidates[j].a.title||
        (unique&&candidates[i].a.src===candidates[j].a.src)))continue;
      chosen.push(i);
      if(chosen.length===3)break;
    }
    if(chosen.length===3)break;
  }
  return chosen.map(i=>candidates[i]);
}

