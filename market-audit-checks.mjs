// Network-free regression for actual Netlify market payload.
import assert from 'node:assert/strict';
import { handler } from './netlify/functions/market.ts';
const upstream=globalThis.fetch;
globalThis.fetch=async url=>{
  const u=new URL(url);
  const key=decodeURIComponent(u.pathname.split('/').at(-1));
  if(key==='SPY')return Response.json({chart:{result:[{meta:{regularMarketPrice:120}}]}});
  if(key==='QQQ')return Response.json({chart:{result:[{meta:{regularMarketPrice:345,previousClose:345}}]}});
  if(key==='DIA')return Response.json({chart:{result:[{meta:{regularMarketPrice:275,previousClose:250}}]}});
  if(u.hostname==='api.coingecko.com')return Response.json({bitcoin:{usd:95000}});
  return new Response('',{status:503});
};
try{
  const r=JSON.parse((await handler({httpMethod:'GET',queryStringParameters:{nocache:'1'}})).body);
  assert.equal(r.stocks.SPY.price,120);
  assert(!Object.hasOwn(r.stocks.SPY,'change24h'));
  assert.equal(r.stocks.QQQ.change24h,0);
  assert.equal(r.stocks.DIA.change24h,10);
  assert.equal(r.crypto.BTC.price,95000);
  assert(!Object.hasOwn(r.crypto.BTC,'change24h'));
  console.log('PASS: omit missing change; preserve genuine flat/positive changes; validate fallback market source');
}finally{globalThis.fetch=upstream}
