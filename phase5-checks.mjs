import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const vite=await createServer({
  configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},esbuild:{jsx:'automatic'},appType:'custom'
});
try {
  const {ReaderPoll}=await vite.ssrLoadModule('/src/components/layout/ReaderPoll.tsx');
  const render=(mode,votes,vote=null)=>renderToStaticMarkup(createElement(ReaderPoll,{
    mode,article:{id:'example',mode},stats:{todayCall:null},votes,vote
  }));
  const blank=render('crypto',null);
  assert.match(blank,/No responses yet/);
  assert.doesNotMatch(blank,/50%/);
  assert.match(blank,/BTC prediction/);
  const world=render('world',{up:3,down:1});
  assert.match(world,/High impact 75%/);
  assert.match(world,/Overhyped 25%/);
  assert.match(world,/SPY prediction/);
  assert.match(render('crypto',{up:2,down:1},'up'),/Bullish 67%/);
  assert.match(render('crypto',null,'down'),/Bearish 100%/);
  console.log('Phase 5 passed: reader sentiment in both editions, empty tallies, and vote percentages.');
} finally { await vite.close(); }
