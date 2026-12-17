import SourceBrief from './SourceBrief';
import {useMemo,useState} from 'react';
import type {Article,AppMode} from '../../types';
import {editionWindow,toneDays,tone} from '../../utils/editions';
import {matchesAnyRadarTerm} from '../../utils/radar';
import {relatedReport} from '../../utils/followStories';
import {CalendarDays,Download} from 'lucide-react';

type Props={mode:AppMode;history:Article[];terms:string[];now:number;persistent:boolean;
  calendar:()=>void;onRead:(a:Article)=>void;timeline:(a:Article,related:Article[])=>void};
const stamp=(n:number)=>new Date(n).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

function makeGraphic(rows:Article[],label:string,range:string,mode:AppMode){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1080;
  const c=canvas.getContext('2d')!;
  const accent=mode==='crypto'?'#ff807b':'#85bcff';
  c.fillStyle='#0c131e'; c.fillRect(0,0,1080,1080);
  c.fillStyle=accent;c.fillRect(0,0,1080,18);
  c.font='bold 32px Arial';c.fillText("HATTY'S NEWS   /   "+mode.toUpperCase(),64,97);
  c.fillStyle='white';c.font='bold 78px Georgia';c.fillText(label,60,200);
  c.fillStyle='#bac7d6';c.font='30px Arial';c.fillText(range,64,260,950);
  rows.slice(0,3).forEach((a,i)=>{
    const y=340+i*226;
    c.fillStyle=accent;c.font='bold 27px Arial';c.fillText('0'+(i+1)+'    '+a.src.toUpperCase(),64,y,940);
    c.font='bold 44px Georgia';c.fillStyle='white';
    const lines=[''];
    for(const word of a.title.split(/\s+/)){
      const line=(lines[lines.length-1]+' '+word).trim();
      if(lines[lines.length-1]&&c.measureText(line).width>944)lines.push(word);
      else lines[lines.length-1]=line;
    }
    lines.slice(0,3).forEach((line,j)=>c.fillText(line+(j===2&&lines.length>3?'...':''),64,y+56+j*50,944));
  });
  c.fillStyle='#bac7d6';c.font='25px Arial';c.fillText('Headlines from the publishers shown above',64,1033);
  return canvas.toDataURL('image/png');
}

export default function Editions({mode,history,terms,now,persistent,calendar,onRead,timeline}:Props){
  const [morning,setMorning]=useState(new Date(now).getHours()<12);
  const [personal,choose]=useState(terms.length>0);
  const [selected,setDay]=useState<number|null>(null);
  const [image,setImage]=useState('');
  const [limit,setLimit]=useState(5);
  const {start,end}=editionWindow(now,morning);
  const pool=useMemo(()=>personal&&terms.length?history.filter(a=>matchesAnyRadarTerm(a,terms)):history,[history,terms,personal]);
  const days=useMemo(()=>toneDays(pool,now),[pool,now]);
  const day=days.find(d=>d.day===selected);
  const rows=day?day.rows:pool.filter(a=>+a.date>=start&&+a.date<end&&+a.date<=now);
  const label=day?'Daily recap':morning?'Morning edition':'Evening edition';
  const range=day?new Date(day.day).toLocaleDateString(undefined,{dateStyle:'long'}):stamp(start)+' - '+stamp(Math.min(end,now));
  const reset=()=>{setImage('');setDay(null);setLimit(5)};
  return <>
    <div className="desk-tools edition-options">
      {[true,false].map(m=><button key={String(m)} aria-pressed={!day&&m===morning} onClick={()=>{setMorning(m);reset()}}>{m?'Morning':'Evening'}</button>)}
      <button onClick={()=>{choose(!personal);reset()}} disabled={!terms.length} aria-pressed={personal&&!!terms.length}>My topics</button>
      <button onClick={calendar}><CalendarDays size={16}/> Economic calendar</button>
    </div>
    <div className="issue-grid">
      <section>
        <h3>{label}</h3>
        <p>{range} &middot; {rows.length} reports{!day&&now<end?' / Updating':''}</p>
        {rows.length>0&&<SourceBrief key={label+range.slice(0,6)+rows.slice(0,32).map(a=>a.id).join(',')} rows={rows}/>}
        {rows.length>0&&<button className="share-issue" onClick={()=>setImage(image?'':makeGraphic(rows,label,range,mode))} aria-expanded={!!image}><Download size={15}/>{image?'Close graphic':'Preview headline graphic'}</button>}
        {image&&<div className="issue-preview">
          <img width={1080} height={1080} src={image} alt={label+' headline graphic for '+range}/>
          <a className="share-issue" download={'hattys-'+mode+'-'+label.split(' ')[0].toLowerCase()+'.png'} href={image}>Download PNG (1080 x 1080)</a>
          <p>You can also save the image directly from its context menu.</p>
        </div>}
        {!rows.length&&<p>No matching reports saved for this window. Try a different edition or view all topics.</p>}
        {rows.slice(0,limit).map(a=>{
          const matches=history.filter(other=>relatedReport(a,other));
          return <article key={a.id}>
            <button className="desk-story" onClick={()=>onRead(a)}><small>{a.src} &middot; {stamp(+a.date)}</small>{a.title}</button>
            {matches.length>0&&<button className="issue-link" onClick={()=>timeline(a,matches)}>Story timeline &middot; {matches.length+1} reports &rarr;</button>}
          </article>
        })}
        {limit<rows.length&&<button className="issue-link" onClick={()=>setLimit(limit+5)}>More headlines</button>}
      </section>
      <section className="tone-box">
        <h3>Headline tone</h3>
        <p>Choose a day to read its coverage.</p>
        <div className="tone-key"><span>Positive</span><span>Mixed or neutral</span><span>Negative</span></div>
        {days.map(d=><button key={d.day} disabled={!d.rows.length} aria-pressed={day===d}
          aria-label={new Date(d.day).toLocaleDateString()+' / '+d.positive+' positive, '+d.mixed+' mixed or neutral, '+d.negative+' negative'}
          onClick={()=>{setImage('');setDay(day===d?null:d.day);setLimit(5)}}>
          {new Date(d.day).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
          <span>{[d.positive,d.mixed,d.negative].map((n,i)=><i key={i} style={{flexGrow:n}}/>)}</span>
          <b>{d.rows.length||'\u2014'}</b>
        </button>)}
        {day&&<p>{day.positive} positive / {day.mixed} mixed or neutral / {day.negative} negative</p>}
        <p>Bars show the share of headlines with positive or negative keywords. Mixed includes both or neither. This estimates wording and can miss context.</p>
        <p>{persistent?'Based on up to 900 reports per edition from your last seven days of browsing. Blank dates have no matching saved reports.':'Browser storage unavailable. History may be incomplete.'}</p>
        {rows.length>0&&<p>Latest headline label &middot; {tone(rows[0].title)}</p>}
      </section>
    </div>
  </>
}
