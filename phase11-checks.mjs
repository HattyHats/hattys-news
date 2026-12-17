import assert from 'node:assert/strict'
import {isTech,markers,today,advance,complete} from './src/utils/readerGoals.ts'
const a={title:'AI systems',id:'1',src:'X',date:new Date(21)}
assert(isTech(a))
assert(!isTech({...a,title:'Air travel'}))
assert(isTech({...a,title:'New phone',matchedCategories:['tech']}))
const at=n=>({...a,date:new Date(n)})
const bins=markers([[10],[20],[40]],[at(10),at(12),at(20),a,at(41)],10)
assert.deepEqual(bins.map(([i,r])=>[i,r.length]),[[0,1],[1,2]])
let g=today('one')
for(const report of [a,a,{...a,id:'2'},{...a,id:'3'}])g=advance(g,report)
assert.equal(g.ids.length,3)
g=advance(g,'lesson')
assert(!complete(g))
g=advance(g,{...a,id:'4',src:'Y'})
assert(complete(g))
assert.equal(advance(g,'lesson').wins,1)
assert.deepEqual(today('two',g),{day:'two',ids:[],sources:[],lesson:false,wins:1})
console.log('Phase 11 passed: tech selection, news marker boundaries, challenges, duplicate reads and daily rollover.')
