export const coins = {BTC:'bitcoin',ETH:'ethereum',SOL:'solana',ADA:'cardano',XRP:'ripple',DOGE:'dogecoin',NEAR:'near',AVAX:'avalanche-2',LINK:'chainlink',SUI:'sui',LTC:'litecoin',BCH:'bitcoin-cash',XLM:'stellar',DOT:'polkadot',ATOM:'cosmos',ALGO:'algorand',HBAR:'hedera-hashgraph',AAVE:'aave',UNI:'uniswap',ICP:'internet-computer'};
export const currencies = ['EUR','GBP','JPY','CAD','AUD','CHF'];
export type Tick = { price:number; change?:number; at:number; source:string };
export type Board = Record<string, Tick>;

export function marketTick(price:number, at:number, source:string, change?:number, now=Date.now()): Tick | null {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(at) || at <= 0 || at > now+30000 || now-at>180000) return null;
  return {price, at, source, change:Number.isFinite(change) ? change : undefined};
}
export function marketStatus(tick:Tick | undefined, now=Date.now()) {
  if (!tick) return 'Unavailable';
  if (now-tick.at > 90000) return 'Stale';
  return tick.source==='Coinbase stream' && now-tick.at<20000 ? 'Live' : 'Snapshot';
}
// Share the same prices and reconnect timer across the ticker and heatmap.
const listeners = new Set<(board:Board)=>void>();
let latest:Board={};
let disconnect:(()=>void)|undefined;
export function watchPrices(deliver:(board:Board)=>void, fx=false) {
  if(fx) return connectPrices(deliver,true);
  listeners.add(deliver);
  if(!disconnect) disconnect=connectPrices(board=>{
    latest=board;
    listeners.forEach(listener=>listener(board));
  },false);
  else deliver(latest);
  return ()=>{
    listeners.delete(deliver);
    if(!listeners.size){ disconnect?.(); disconnect=undefined; latest={}; }
  };
}
function connectPrices(deliver:(board:Board)=>void, fx:boolean) {
  const board:Board = {};
  let stopped=false, socket:WebSocket | undefined, retry=1000, nextAttempt=0, lastPoll=0, fetching=false;
  let lastTraffic=0, dirty=false;
  const accept=(symbol:string,quote:Tick | null)=>{
    if(stopped || !quote || (board[symbol] && board[symbol].at >= quote.at)) return;
    board[symbol]=quote;
    dirty=true;
  };
  function connect(){
    if(fx || stopped || socket || Date.now()<nextAttempt) return;
    const failed=()=>{
      socket=undefined;
      nextAttempt=Date.now()+retry;
      retry=Math.min(60000,retry*2);
    };
    try {
      const ws=new WebSocket('wss://ws-feed.exchange.coinbase.com');
      socket=ws;
      lastTraffic=Date.now();
      ws.onopen=()=>ws.send(JSON.stringify({type:'subscribe',product_ids:Object.keys(coins).map(s=>s+'-USD'),channels:['ticker']}));
      ws.onmessage=event=>{
        try {
          const data=JSON.parse(event.data);
          if(data.type!=='ticker'||!data.product_id?.endsWith('-USD'))return;
          const symbol=data.product_id.slice(0,-4);
          if(!Object.hasOwn(coins,symbol))return;
          const price=Number(data.price),open=Number(data.open_24h);
          const tick=marketTick(price,Date.parse(data.time),'Coinbase stream',open>0?(price/open-1)*100:undefined);
          if(!tick)return;
          retry=1000;lastTraffic=Date.now();
          accept(symbol,tick);
        }catch{}
      };
      ws.onerror=()=>ws.close();
      ws.onclose=failed;
    }catch{failed()}
  }
  async function poll(){
    if(fetching || Date.now()-lastPoll<45000)return;
    if(!fx && Object.keys(coins).every(k=>marketStatus(board[k])==='Live'))return;
    fetching=true;
    lastPoll=Date.now();
    try {
      const path=fx?'https://api.coinbase.com/v2/exchange-rates?currency=USD':
        'https://api.coingecko.com/api/v3/simple/price?ids='+Object.values(coins).join(',')+'&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true';
      const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(8500)});
      if(!response.ok)return;
      const data=await response.json();
      if(fx){
        for(const symbol of currencies)accept(symbol,marketTick(Number(data.data?.rates?.[symbol]),Date.now(),'Coinbase FX'));
      }else{
        for(const [symbol,id] of Object.entries(coins)){
          const item=data[id];
          if(!item || marketStatus(board[symbol])==='Live')continue;
          accept(symbol,marketTick(item.usd,item.last_updated_at*1000,'CoinGecko',item.usd_24h_change));
        }
      }
    }catch{}finally{fetching=false}
  }
  let lastEmit=0;
  function step(){
    if(stopped || document.hidden)return;
    if(socket && Date.now()-lastTraffic>45000)socket.close();
    connect();
    void poll();
    if(dirty || Date.now()-lastEmit>=5000){
      lastEmit=Date.now();
      dirty=false;
      deliver({...board});
    }
  }
  const timer=window.setInterval(step,1500);
  document.addEventListener('visibilitychange',step);
  step();
  return ()=>{
    stopped=true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange',step);
    if(socket){socket.onclose=null;socket.close()}
  };
}
