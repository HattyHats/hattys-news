import { useState } from 'react';
import { computeStoryPulse, type PulseVote } from '../../utils/communityPulse';
import type { DailyCallStats } from '../../utils/dailyCall';
import type { DailyCallCrowdData } from '../../utils/communityApi';
import type { Article, AppMode } from '../../types';

type Props = {
  article:Article; mode:AppMode; vote:PulseVote|null; votes?:{up:number,down:number};
  onVote:(id:string,direction:PulseVote)=>void;
  stats:DailyCallStats; crowd?:DailyCallCrowdData|null;
  price?:string; fresh:boolean; predict:(direction:'up'|'down')=>void;
};

export function ReaderPoll({article,mode,vote,votes,onVote,stats,crowd,price,fresh,predict}:Props) {
  const [forecast,setForecast]=useState(false);
  const symbol=mode==='world'?'SPY':'BTC';
  const pulse=computeStoryPulse(article,mode,vote,votes);
  const call=stats.todayCall;
  const tally=forecast?(crowd?.mode===mode ? crowd : null):pulse;
  const count=forecast?(crowd?.mode===mode ? crowd.total : 0):pulse.totalVotes;
  const up=count && tally ? tally.upPct : null;
  const selected=forecast?call?.direction:vote;
  return <section className="reader-poll" aria-label="Reader polls">
    <div className="poll-nav">
      <button aria-pressed={!forecast} onClick={()=>setForecast(false)}>Story sentiment</button>
      <button aria-pressed={forecast} onClick={()=>setForecast(true)}>{symbol} prediction</button>
    </div>
    <div className="poll-main">
      <div>
        <h3>{forecast?'Where will '+symbol+' be in 24 hours?':mode==='world'?'How much does this story matter?':'How does this story affect your outlook?'}</h3>
        <p aria-live="polite">{forecast?
          call?'Your pick was '+(call.direction==='up'?'higher':'lower')+' from $'+call.entryPrice.toLocaleString('en-US',{maximumFractionDigits:2}):
          fresh?'From '+price+' \u00b7 One pick per day':'Waiting for an updated price':
          vote?'Your reaction is selected. Tap again to remove it.':'Choose your reaction.'}</p>
      </div>
      <div className="poll-options">
        {(['up','down'] as const).map(dir=><button key={dir} aria-pressed={selected===dir}
          disabled={forecast&&(!fresh||!!call)} onClick={()=>forecast?predict(dir):onVote(article.id,dir)}>
          {forecast?dir==='up'?'Higher':'Lower':mode==='world'?dir==='up'?'High impact':'Overhyped':dir==='up'?'Bullish':'Bearish'}
          {up!==null&&' '+(dir==='up'?up:100-up)+'%'}
        </button>)}
      </div>
    </div>
    {up!==null&&<div className="poll-meter"><span style={{width:up+'%'}}/></div>}
    <small>{count?count.toLocaleString()+(count===1?' response':' responses'):'No responses yet'}
      {forecast&&' \u00b7 Scored on the first changed quote after 24 hours.'}
      {forecast&&stats.totalResolved>0&&' Your record: '+stats.wins+' wins, '+stats.losses+' losses.'}</small>
  </section>
}
