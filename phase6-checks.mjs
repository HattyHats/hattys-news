import assert from 'node:assert/strict';
import {countryIndex,countryPaths} from './src/utils/atlas.ts';
import {watchPrices} from './src/utils/marketStream.ts';

const reports=[{title:'Beijing talks with U.S. officials',snippet:'China'},
  {title:'Join us for the briefing'}, {title:'South Sudan elections'}, {title:'Kyiv and Moscow'}];
const table=countryIndex(['United States','China','Sudan','South Sudan','Ukraine','Russia'],reports);
assert.deepEqual(table.get('United States'),[reports[0]]);
assert.deepEqual(table.get('China'),[reports[0]]);
assert.equal(table.get('Sudan').length,0);
assert.equal(table.get('South Sudan').length,1);
assert.equal(table.get('Ukraine').length,1);
assert.equal(table.get('Russia').length,1);

const geometry={type:'Polygon',properties:{name:'Test'},arcs:[[0]]};
const atlas={objects:{countries:{geometries:[geometry]}},transform:{scale:[1,1],translate:[0,0]},
  arcs:[[[179,20],[-358,0],[0,-1],[358,0],[0,1]]]};
for(const id of [0,-1]){
  geometry.arcs=[[id]];
  const shape=countryPaths(atlas)[0];
  const parts=shape.path.split('M').filter(Boolean);
  assert.equal(parts.length,2);
  for(const part of parts){
    const xs=part.split('L').map(p=>parseFloat(p));
    assert.ok(Math.max(...xs)-Math.min(...xs)<10);
  }
}
let sockets=0,closed=0;
globalThis.WebSocket=class{constructor(){sockets++}close(){closed++}};
globalThis.window={setInterval:()=>1,clearInterval:()=>{}};
globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
globalThis.fetch=async()=>({ok:false});
const ticker=watchPrices(()=>{});
const heat=watchPrices(()=>{});
assert.equal(sockets,1);
heat();
assert.equal(closed,0);
ticker();
assert.equal(closed,1);
console.log('Phase 6 passed: country matching, international date line, reversed borders, shared ticker connection.');
