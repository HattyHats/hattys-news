import assert from 'node:assert/strict';
import { collectStories, parseCandles } from './src/utils/dailyDesk.ts';
import { build } from 'vite';

const now=1800000000000;
const interval=900000;
const row=(n,price)=>[(now-n*interval)/1000,0,0,0,price];
const rows=Array.from({length:100},(_,i)=>row(i,i+1));
const points=parseCandles([...rows,row(1,2),null,row(2,-3),row(4,NaN)],now,interval);
assert.equal(points.length,96);
assert.deepEqual(points.at(-1),[now,2]);
assert.deepEqual(points[0],[now-95*interval,97]);
assert.deepEqual(parseCandles({},now,interval),[]);

const news=(id,src,time)=>({id,src,date:new Date(now+time)});
const a=news('a','One',-100),b=news('b','Two',-200),c=news('c','Two',-300);
const next=news('future','Three',100);
const clusters=new Map([['a',[a,b,c,next]],['b',[a,c]]]);
const stories=collectStories([b,a,next,c],clusters,now-300,now);
assert.equal(stories.length,1);
assert.equal(stories[0].article,a);
assert.equal(stories[0].count,2);
assert.deepEqual(stories[0].related,[b,c]);
assert.equal(collectStories([a],clusters,+a.date,now).length,0);

const bundle=await build({configFile:false,logLevel:'silent',build:{write:false,lib:{entry:'src/utils/radar.ts',formats:['es']}}});
const {matchesSingleRadarTerm:match}=await import('data:text/javascript;base64,'+Buffer.from(bundle[0].output[0].code).toString('base64'));
for(const [title,term,expected] of [
  ['Canadian stocks','ADA',false],['Cardano vote','ADA',true],['Officials said','AI',false],
  ['AI advances','AI',true],['Bitcoin near high','NEAR',false],['NEAR Protocol votes','NEAR',true]
])assert.equal(match({title,src:'Wire'},term),expected);
console.log('Phase 4 passed: market history, topic relevance, report grouping, time windows and source counts.');