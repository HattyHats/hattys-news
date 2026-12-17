import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {tone,toneDays,editionWindow,mergeArchive,readArchive,storeArchive} from './src/utils/editions.ts';
import {calendarFile,schedule} from './src/utils/events.ts';
import {coins} from './src/utils/marketStream.ts';
const day=86400000,now=+new Date(2026,11,16,19);
const report=(id,age,mode='crypto')=>({id,mode,title:'Cardano budget proposal passes committee vote '+id,
  src:'Example',date:new Date(now-age),link:'https://example.org/'+id,matchedCategories:[]});
const a=report('a',day),b=report('b',5*day);
const rows=mergeArchive('crypto',[a,report('x',day,'world')],[a,b,report('old',8*day),report('future',-10)],now);
assert.deepEqual(rows,[a,b]);
let saved='';
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(_,v)=>saved=v,getItem:()=>saved}});
assert.ok(storeArchive('crypto',rows));
assert.equal(+readArchive('crypto',now)[1].date,+b.date);
assert.equal(readArchive('world',now).length,0);
assert.equal(mergeArchive('crypto',Array.from({length:950},(_,i)=>report(String(i),i)),[],now).length,900);
assert.equal(tone('Stocks rise after approval'),'positive');
assert.equal(tone('Markets plunge amid crisis'),'negative');
assert.equal(tone('Markets plunge as bonds rally'),'mixed');
assert.equal(toneDays(rows,now)[1].rows.length,1);
assert.equal(editionWindow(now,true).end,editionWindow(now,false).start);
assert.equal(new Date(editionWindow(now,false).end).getHours(),18);
for(const symbol of 'BTC ETH SOL ADA XRP DOGE NEAR AVAX LINK SUI LTC BCH'.split(' ')) assert.ok(coins[symbol]);
assert.match(calendarFile(schedule[0]),/DTSTART:20261217T133000Z/);
assert.match(calendarFile(schedule.find(e=>e.source==='Fed')),/DTEND;VALUE=DATE:20270128/);
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},appType:'custom'});
try{
  const {buildStoryTimeline}=await vite.ssrLoadModule('/src/utils/storyTimeline.ts');
  const timeline=buildStoryTimeline(a,[],rows);
  assert.deepEqual(timeline.map(r=>r.article.id),['b','a']);
  assert.match(timeline[0].utcTimeStr,/2026-12-/);
}finally{await vite.close()}
console.log('Phase 7 passed: seven-day history, timeline dates, keyword tone, editions, markets and calendar exports.');
