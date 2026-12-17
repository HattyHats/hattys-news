import {useState} from 'react';
import {schedule,calendarFile} from '../../utils/events';

export function EventDates(){
  const [filter,set]=useState('All');
  const now=Date.now();
  const next=schedule.filter(e=>(filter==='All'||e.source===filter)&&e.start+(e.source==='Fed'?172800000:0)>now);
  return <section className="event-dates">
    <h3>Upcoming US events</h3>
    <p>Selected dates checked Dec 16, 2026. BLS releases through February and tentative Fed meetings through November 2027. Verify changes with the publisher.</p>
    <div>{['All','BLS','Fed'].map(f=><button key={f} aria-pressed={filter===f}
      onClick={()=>set(f)}>{f==='BLS'?'Jobs & prices':f}</button>)}</div>
    {!next.length&&<p>No remaining dates in this selection.</p>}
    {next.map(e=><article key={e.date}>
      <div><strong>{e.title}</strong>
        <p>{e.source==='Fed'?new Date(e.start).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})+
          '-'+new Date(e.start+86400000).getUTCDate()+', 2027':new Date(e.start).toLocaleString(undefined,
          {month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</p></div>
      <a target="_blank" rel="noopener noreferrer" href={e.url}>{e.source} schedule</a>
      <a download={'hatty-'+e.date+'.ics'} href={'data:text/calendar;charset=utf-8,'+encodeURIComponent(calendarFile(e))}>Add to calendar</a>
    </article>)}
  </section>
}
