import assert from 'node:assert/strict'
import {sentimentHistory,topicWeek,selectBrief} from './src/utils/frontDesk.ts'
const now=Date.UTC(2026,11,16,12),day=86400000
const row=(d,v)=>({value:String(v),value_classification:'Test',timestamp:String((now-d*day)/1000)})
const sample=sentimentHistory([row(1,0),row(0,0),row(7,77),row(30,40),row(3,-1),row(-1,50)],now)
assert.equal(sample.value,'0')
assert.equal(sample.previous_value,'0')
assert.equal(sample.history[23],77)
assert.equal(sample.history[0],40)
assert.equal(sample.history[27],null)
assert.equal(sentimentHistory([row(0,101),null,row(33,90)],now),null)
assert.equal(sentimentHistory([row(2,40),row(0,50)],now).previous_value,undefined)
const story=(id,src,d)=>({article:{id,src,title:'BTC',date:new Date(now-d*day)},count:1,related:[]})
const a=story(1,'A',0),b=story(2,'A',1),c=story(3,'B',2)
assert.deepEqual(selectBrief([a,b,c],[b],now-day).map(p=>p.article.id),[2,3,1])
assert.deepEqual(topicWeek([a,b,c,story(4,'D',7),story(5,'E',-1)].map(s=>s.article),/BTC/,now),[0,0,0,0,1,1,1])
console.log('Phase 10 passed: personalized ranking, publisher diversity, historical windows, sentiment gaps and zero scores.')
