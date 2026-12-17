import assert from 'node:assert/strict';
import { marketTick, marketStatus, watchPrices } from './src/utils/marketStream.ts';
import { snapshot, addUpdates, writeFollowing, readFollowing } from './src/utils/followStories.ts';
import { shareStory } from './src/utils/feedHealth.ts';

const now = Date.now();
const tick = marketTick(120, now, 'Coinbase stream', 2, now);
assert.equal(marketStatus(tick, now), 'Live');
assert.equal(marketStatus(tick, now+20000), 'Snapshot');
assert.equal(marketStatus(tick, now+90001), 'Stale');
assert.equal(marketStatus(undefined), 'Unavailable');
for (const [price, at] of [[0,now],[NaN,now],[100,now+31000],[120,now-181000]]) {
  assert.equal(marketTick(price, at, 'Coinbase stream', undefined, now), null);
}

let socket, step, board, closed;
globalThis.WebSocket = class {
  constructor() {socket=this}
  close(){closed=true}
};
globalThis.window = {setInterval(fn){step=fn}, clearInterval(){}};
globalThis.document = {hidden:false,addEventListener(){},removeEventListener(){}};
globalThis.fetch = async () => ({ok:true,json:async()=>({
  bitcoin:{usd:99,last_updated_at:Math.floor(now/1000)},
  cardano:{usd:0.4,last_updated_at:Math.floor(now/1000),usd_24h_change:-2}
})});
const stop=watchPrices(value=>{board=value});
for(const [price,time] of [[120,now],[90,now-10000]]){
  socket.onmessage({data:JSON.stringify({type:'ticker',product_id:'BTC-USD',price,open_24h:100,time:new Date(time)})});
}
await new Promise(resolve=>setImmediate(resolve));
step();
assert.equal(board.BTC.price,120);
assert.equal(Math.round(board.BTC.change),20);
assert.equal(marketStatus(board.ADA),'Snapshot');
assert.equal(board.ADA.change,-2);
stop();
assert.ok(closed);

const report = i => ({id:String(i),title:'Cardano governance committee votes on budget '+i,
  src:'Daily',primaryCat:'News',matchedCategories:[],mode:'crypto',link:'https://example.org/'+i,date:new Date(now-10000+i*100),snippet:'x'.repeat(500)});
const root=snapshot(report(0));
assert.equal(root.snippet.length,350);
const follows=[{root,started:now-9950,seen:now-9950,updates:[]}];
assert.equal(addUpdates(follows,[root,report(-1),report(101),{...report(1),mode:'world'},
  {...report(2),title:'Cardano price climbs higher today'}],now),follows);
const articles=Array.from({length:10},(_,i)=>report(i+1));
const updated=addUpdates(follows,[...articles,report(10)],now);
assert.deepEqual(updated[0].updates.map(a=>a.id),['10','9','8','7','6','5','4','3']);
assert.equal(addUpdates(updated,articles,now),updated);
let saved;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:()=>saved,setItem:(_,value)=>{saved=value}
}});
assert.ok(writeFollowing(updated));
assert.deepEqual(readFollowing(),updated);
saved='invalid';
assert.deepEqual(readFollowing(),[]);
const shared=new URL(shareStory('https://example.org/?previous=true','crypto',root.id,root.title,root.link));
assert.equal(shared.searchParams.get('source'),root.link);
assert.equal(shared.searchParams.get('q'),root.title);
assert.ok(!shared.searchParams.has('previous'));
console.log('Phase 3 passed: quote freshness, stream and fallback, story matching, storage, sharing.');
