import {useEffect,useMemo,useState} from 'react';
import type {Article} from '../../types';
import {highlights} from '../../utils/insights';
import {publisherLink} from '../../utils/feedHealth';

type LocalModel={summarize:(input:string)=>Promise<string>;destroy:()=>void};
type API={availability:(options:object)=>Promise<string>;create:(options:object)=>Promise<LocalModel>};
const options={type:'tldr',length:'short',format:'plain-text',expectedInputLanguages:['en'],outputLanguage:'en'};
export default function SourceBrief({rows,daily=false}:{rows:Article[],daily?:boolean}){
  const selected=useMemo(()=>highlights(rows),[rows]);
  const [model,ready]=useState<API|null>(null);
  const [summary,setSummary]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState(false);
  useEffect(()=>{
    const api=(window as Window & {Summarizer?:API}).Summarizer;
    if(api?.availability)api.availability(options).then(s=>{if(s==='available')ready(api)}).catch(()=>{});
  },[]);
  async function summarize(){
    if(!model||busy)return;
    setBusy(true);fail(false);
    let session:LocalModel|undefined;
    try{
      session=await model.create(options);
      const items=[];
      for(const {a} of selected){
        const text=await session.summarize(a.title+'\n'+(a.snippet||'').slice(0,1200));
        if(!text.trim())throw Error();
        items.push(text.trim());
      }
      setSummary(items);
    }catch{fail(true)}finally{session?.destroy();setBusy(false)}
  }
  if(!selected.length)return null;
  return <section className="source-brief">
    <div><h4>{daily?'Today’s highlights':'In brief'}</h4>
      {model&&<button disabled={busy} onClick={()=>summary.length?setSummary([]):summarize()}>
        {busy?'Summarizing...':summary.length?'Show excerpts':'Summarize with local AI'}</button>}</div>
    <p>{summary.length?'On-device AI summaries can contain mistakes. Check each source.':'Automatically selected headlines and excerpts paired with their original sources.'}
      {error&&' AI unavailable. Showing excerpts.'}</p>
    {daily&&!model&&<p>Local AI is unavailable here. These highlights use the original reporting.</p>}
    {selected.map(({a,text},i)=><article key={a.id}>
      <span>{String(i+1).padStart(2,'0')}</span>
      <div>{summary[i]||text} {publisherLink(a.link)?<a target="_blank" rel="noopener noreferrer" href={a.link}>{a.src} &#8599;</a>:a.src}</div>
    </article>)}
  </section>
}
