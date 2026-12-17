import type {Following} from '../../utils/followStories';
import type {DailyStreakState} from '../../utils/dailyHabit';
import type {DailyCallStats} from '../../utils/dailyCall';
import type {Article} from '../../types';
import {formatTimeAgo} from '../../utils/formatters';
import {coins} from '../../utils/marketStream';

export type Progress = {
  follows:Following[];streak:DailyStreakState;calls:DailyCallStats;
  quotes:Record<string,{formatted:string}>; timestamps:Record<string,number>;
};
export function ReaderDashboard({progress,onRead,terms,chart}:{
  progress:Progress;onRead:(a:Article)=>void;terms:string[];chart?:(s:string)=>void
}){
  const {follows,streak,calls,quotes,timestamps}=progress;
  const achievements=[
    {title:'Regular reader',done:streak.bestStreak,target:3,unit:'consecutive days'},
    {title:'Full week',done:streak.bestStreak,target:7,unit:'consecutive days'},
    {title:'First win',done:calls.wins,target:1,unit:'correct prediction'},
    {title:'Five wins',done:calls.wins,target:5,unit:'correct predictions'}
  ];
  const updates=follows.map(f=>({article:f.updates[0]||f.root,unread:f.updates.filter(a=>+a.date>f.seen).length}))
    .sort((a,b)=>b.unread-a.unread||+b.article.date- +a.article.date);
  const symbols=Object.entries(coins).filter(([key,name])=>terms.some(t=>t.toUpperCase()===key||t.toLowerCase()===name));
  return <div className="reader-dashboard">
    <div className="reader-stats">
      <div><b>{streak.count}</b>Day streak</div>
      <div><b>{calls.wins} / {calls.totalResolved}</b>Correct picks</div>
      <div><b>{follows.length}</b>Following</div>
    </div>
    <details>
      <summary>Achievements &middot; {achievements.filter(a=>a.done>=a.target).length} of 4 earned</summary>
      <div className="reader-badges">{achievements.map(a=><div key={a.title}>
        <strong>{a.done>=a.target?'\u2713 ':''}{a.title}</strong>
        <progress value={Math.min(a.target,a.done)} max={a.target} aria-label={a.title}/>
        <small>{Math.min(a.done,a.target)} / {a.target} {a.unit}</small>
      </div>)}</div>
      <p>Streaks count visits across both editions. Prediction records are separate for each edition and saved in this browser.</p>
    </details>
    {chart&&symbols.length>0&&<div className="desk-tools">{symbols.map(([s])=><button key={s}
      onClick={()=>chart(s)}>{s} {Date.now()-timestamps[s]<90000?quotes[s]?.formatted:'Chart'} &#8599;</button>)}</div>}
    {updates.length>0&&<details open={updates.some(a=>a.unread>0)}>
      <summary>Latest from stories you follow</summary>
      {updates.map(({article:a,unread},i)=><button className="desk-story" key={i} onClick={()=>onRead(a)}>
        <small>{a.src} &middot; {formatTimeAgo(a.date)} {unread>0&&' / '+unread+' new'}</small>{a.title}
      </button>)}
    </details>}
  </div>
}
