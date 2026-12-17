const fed='https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
const releases=[
 ['2026-12-17','Import and export prices'],['2026-12-18','State employment',10],['2026-12-30','Metro area employment',10],
 ['2027-01-05','Job openings',10],['2027-01-08','US jobs report'],['2027-01-13','Consumer prices (CPI)'],
 ['2027-01-14','Producer prices (PPI)'],['2027-01-15','Import and export prices'],
 ['2027-02-02','Job openings',10],['2027-02-05','US jobs report'],['2027-02-11','Consumer prices (CPI)'],
 ['2027-02-12','Producer prices (PPI)'],['2027-02-17','Import and export prices']
] as const;
export const schedule=[
  ...releases.map(([date,title,hour])=>({
    date,title,source:'BLS',url:'https://www.bls.gov/schedule/'+date.slice(0,4)+'/'+date.slice(5,7)+'_sched.htm',
    start:Date.parse(date+(hour?'T15:00:00Z':'T13:30:00Z'))
  })),
  ...['01-26','03-16','04-27','06-08','07-27','09-14','10-26','11-16'].map(md=>{
    const date='2027-'+md;
    return {date,title:'FOMC meeting',source:'Fed',url:fed,start:Date.parse(date+'T00:00:00Z')};
  })
].sort((a,b)=>a.start-b.start);
export type Scheduled=typeof schedule[number];
const utc=(t:number)=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
export function calendarFile(e:Scheduled,now=Date.now()){
  const times=e.source==='Fed'?['DTSTART;VALUE=DATE:'+utc(e.start).slice(0,8),
    'DTEND;VALUE=DATE:'+utc(e.start+172800000).slice(0,8)]:['DTSTART:'+utc(e.start),'DURATION:PT15M'];
  return ['BEGIN:VCALENDAR','VERSION:2.0',"PRODID:-//Hattys News//Events//EN",'BEGIN:VEVENT',
    'UID:'+e.date+'-'+e.source+'@hattys-news','DTSTAMP:'+utc(now),...times,'SUMMARY:'+e.title,
    'URL:'+e.url,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
