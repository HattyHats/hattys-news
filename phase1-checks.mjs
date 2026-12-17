// Run with Node 24. No dependencies or live requests. The preview exercises
// the same feed callbacks as App.tsx with simulated RSS and in-memory storage.
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const app = read('src/App.tsx');
function section(start, end) {
  const i = app.indexOf(start), j = app.indexOf(end,i);
  assert.ok(i >= 0 && j > i, 'Missing app section ' + start);
  return app.slice(i,j);
}
const modules = ['config/feeds','config/assets','config/photos','utils/feedHealth','utils/sourceHealth','utils/classifier',
  'utils/textCleaner','utils/formatters','utils/dailyCall','utils/communityApi','utils/storage',
  'utils/signalFilter','utils/clustering'];
const core = modules.map(name => read('src/' + name + '.ts')).join('\n')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'');
const logic = stripTypeScriptTypes(core + '\n' +
  section('function pickFeedThumbnail','// Modular Components') + `
const memory = new Map();
const localStorage = {getItem:key=>memory.get(key) ?? null,setItem:(key,val)=>memory.set(key,val)};
async function simulate(mode, number, cached = [], scenario = '') {
  const feeds = mode === 'world' ? WORLD_FEEDS : CRYPTO_FEEDS;
  const useCallback = fn => fn;
  const state = {articles:cached, received:null, time:lastFeedTime(mode)};
  const articlesRef={current:cached}, rotationSeedRef={current:0}, fetchSeqRef={current:0}, syncBusy={current:false};
  const setArticles = data=>state.articles=data, setReceived = n=>state.received=n,
    setSourceHealth = health=>{state.sourceHealth=health; state.time=lastFeedTime(mode);}, setSyncing = busy=>state.busy=busy, setLoading=()=>{};
  const fetchHackerNewsFlashWire=async()=>[], fetchUsgsEarthquakeWire=async()=>[];
  const fetch = async path=>{
    if(scenario==='offline') throw Error('Test outage');
    const params=new URL(path,'https://example.org').searchParams;
    const single=params.get('url');
    const urls=single?[single]:JSON.parse(params.get('urls'));
    const results={};
    for(const url of urls){
      const i=feeds.findIndex(f=>f.u===url);
      const item={title:(mode==='crypto'?'Bitcoin':'World')+' test report '+i, link:'https://example.org/'+i,
        pubDate:new Date(Date.now()-60000).toISOString()};
      results[url]={items:i>=0&&i<number?[item]:[],stale:scenario==='stale'};
    }
    return {ok:scenario!=='fallback'||!!single, headers:{get:()=>scenario==='stale'?'1':'0'},
      json:async()=>single?results[single]:{results}};
  };
` + section('  const mapRawItemsToArticles', '  const fetchFearGreed') + `
  await loadNews(true);
  return state;
}
function score(hours, price=101) {
  const createdAt=Date.now()-hours*3600000;
  return resolveDueDailyCalls([{assetSymbol:'BTC',direction:'up',status:'pending',entryPrice:100,
    createdAt,dateStr:'2000-01-01'}],{BTC:{price}},new Set(['BTC']),{BTC:Date.now()}).calls[0].status;
}
return {simulate,score,feedStatus,normalizeCrowd,alertCandidate,storyKey,shareStory,publisherLink,
  safeParseDate,formatTimeAgo,loadCachedArticlesForMode,saveArticlesCache,
  totals:{crypto:CRYPTO_FEEDS.length,world:WORLD_FEEDS.length}};
`.replace('return {simulate,score','const api = {simulate,score'));
const api = Function(logic + '\nreturn api')();
for(const [mode,total] of Object.entries(api.totals)){
  for(const [count,scenario,expected] of [[total,'',total],[total-2,'',total-2],[total,'fallback',total],[total,'stale',0],[0,'offline',0]]){
    const cached = [{id:'cached'}];
    const result = await api.simulate(mode,count,cached,scenario);
    assert.equal(result.received,expected);
    assert.equal(result.busy,false);
    assert.equal(result.sourceHealth.length,total);
    assert.equal(result.sourceHealth.filter(row=>row.outcome==='stories').length,expected);
    if(!expected) assert.equal(result.articles,cached);
    else assert.equal(result.articles.length,expected);
  }
}
for (const [hours,price,result] of [[2/60,101,'pending'],[23.99,101,'pending'],[24,101,'won'],[25,99,'lost'],[25,100,'pending']])
  assert.equal(api.score(hours,price),result);
for(const [up,down,pct] of [[0,3,0],[1,0,100],[2,1,67],[0,0,50]]){
  const result=api.normalizeCrowd('world','today',{up,down});
  assert.equal(result.upPct,pct);
  assert.equal(result.upPct+result.downPct,100);
}
for(const date of [undefined,null,'bad',Date.now()+86400000]) assert.equal(api.formatTimeAgo(api.safeParseDate(date)),'Time unavailable');
const example={id:'world-USGS-test',src:'USGS Seismic Wire',title:'Seismic activity',mode:'world',date:new Date(),link:'https://example.org/1'};
api.saveArticlesCache('world',[example]);
assert.equal(api.loadCachedArticlesForMode('world')[0].id,example.id);
const other={...example,id:'world-HN-test',link:'https://example.org/2'};
assert.notEqual(api.storyKey(example),api.storyKey(other));
assert.equal(api.alertCandidate([example],'test'),undefined);
assert.equal(api.alertCandidate([other,example],'test'),other);
assert.equal(api.alertCandidate([example,other],'test'),undefined);
assert.equal(new URL(api.shareStory('https://hattynews.org','world',example.id,example.title,example.link)).searchParams.get('source'),example.link);
assert.equal(api.publisherLink('javascript:void(0)'),'');
console.log('PASS: Crypto and World feeds, outages, cache, predictions, percentages, timestamps, alerts and links');
if(process.argv.includes('--preview')){
  const template=read('phase1-template.html');
  writeFileSync(new URL('Hatty-Phase-1.html', import.meta.url),template.replace('/* APP_LOGIC */',()=>logic));
}
