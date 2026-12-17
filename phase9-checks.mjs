import assert from 'node:assert/strict'
import {preferences,canNotify,validHolding,valuation,rails} from './src/utils/editionPrefs.ts'
import {coins} from './src/utils/marketStream.ts'
import {pageMeta} from './src/utils/pageMeta.ts'
const symbols=Object.keys(coins)
assert.equal(symbols.length,20)
for(const k of 'XLM DOT ATOM ALGO HBAR AAVE UNI ICP'.split(' ')) assert.ok(symbols.includes(k))
assert.deepEqual(preferences({order:['Markets','Markets']}).order,rails)
const order=[...rails].reverse()
assert.deepEqual(preferences({order}).order,order)
const p=preferences({quiet:true,gap:15})
const at=h=>new Date(2026,10,3,h)
for(const h of [22,23,0,6]) assert.equal(canNotify(p,at(h),0),false)
assert(canNotify(p,at(7),0))
assert(!canNotify(p,at(10),+at(10)-899999))
assert(canNotify(p,at(10),+at(10)-900000))
assert(!canNotify({...p,start:9,end:18},at(12),0))
const row={symbol:'ADA',units:0.25,cost:0}
assert(validHolding(row,symbols))
for(const change of [{symbol:'BAD'},{cost:-1},{units:NaN},{units:Infinity},{units:0}]) assert(!validHolding({...row,...change},symbols))
const quotes={ADA:{at:100000,price:2},BTC:{at:1,price:100}}
assert.deepEqual(valuation([row,{symbol:'BTC',units:2},{symbol:'DOT',units:1}],quotes,100000),{total:0.5,values:[0.5,null,null],complete:false})
assert.equal(new URL(pageMeta('crypto',{id:'123',title:'test',src:'Desk'}).url).searchParams.get('page'),'story')
console.log('Phase 9 passed: portfolio, markets, quiet hours, cooldown, section order and story pages.')
