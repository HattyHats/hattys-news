import assert from 'node:assert/strict'
import {sourceStats,watchSymbols,readHub,hubPath} from './src/utils/editionHub.ts'
import {coins} from './src/utils/marketStream.ts'
import {catalog,questions} from './src/utils/lessons.ts'
const symbols=Object.keys(coins),topics=catalog.map(c=>c[0])
assert.equal(topics.length,10)
for(const t of topics)assert(questions[t].slice(1,3).includes(questions[t][3]))
const base='http://localhost:5173/?mode=crypto&story=1&q=old'
for(const view of [...symbols.map(s=>'coin:'+s),...topics.map(t=>'learn:'+t),'sources','markets','learn','']){
  const url=new URL(hubPath(base,view))
  assert.equal(readHub(url.search,symbols,topics,true),view)
  assert(!url.searchParams.has('story')&&!url.searchParams.has('q'))
}
assert.equal(readHub('?coin=BTC',symbols,topics,false),'')
assert.equal(readHub('?coin=BAD',symbols,topics,true),'')
assert.deepEqual(watchSymbols(['ADA','ADA','BTC',null,'BAD'],symbols),['ADA','BTC'])
assert.deepEqual(watchSymbols({},symbols),[])
const now=Date.now(),report=(src,link,age)=>({src,link,date:new Date(now-age)})
const sample=sourceStats([report('A','a',10),report('B','b',15),report('A','a',50),report('A','c',1),report('C','d',86400000),report('D','e',-1)],now)
assert.equal(sample.total,3)
assert.equal(sample.rows[0].share,2/3)
assert.equal(sample.rows[0].items[0].link,'c')
assert.deepEqual(sourceStats([],now),{rows:[],total:0})
console.log('Phase 12 passed: coin and lesson URLs, watchlists and publisher share calculations.')
