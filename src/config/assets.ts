import { AssetDefinition, TickerToken, TapeQuote, CommodityItem } from '../types';

export const ASSET_DEFINITIONS: AssetDefinition[] = [
  // Top Cryptocurrencies
  { id:'XLM',symbol:'XLM',name:'Stellar',type:'crypto',regex:/\b(XLM|Stellar)\b/i,color:'#0ea5b7',marketKey:'XLM' },
  { id:'DOT',symbol:'DOT',name:'Polkadot',type:'crypto',regex:/(?:\$DOT\b|\bPolkadot\b|\bDOT\s+(?:token|price|crypto|coin)\b)/i,color:'#0ea5b7',marketKey:'DOT' },
  { id:'ATOM',symbol:'ATOM',name:'Cosmos',type:'crypto',regex:/(?:\$ATOM\b|\bCosmos\b|\bATOM\s+(?:token|price|crypto|coin)\b)/i,color:'#0ea5b7',marketKey:'ATOM' },
  { id:'ALGO',symbol:'ALGO',name:'Algorand',type:'crypto',regex:/(?:\$ALGO\b|\bAlgorand\b|\bALGO\s+(?:token|price|crypto|coin)\b)/i,color:'#0ea5b7',marketKey:'ALGO' },
  { id:'HBAR',symbol:'HBAR',name:'Hedera Hashgraph',type:'crypto',regex:/\b(HBAR|Hedera Hashgraph)\b/i,color:'#0ea5b7',marketKey:'HBAR' },
  { id:'AAVE',symbol:'AAVE',name:'Aave',type:'crypto',regex:/\b(AAVE|Aave)\b/i,color:'#0ea5b7',marketKey:'AAVE' },
  { id:'UNI',symbol:'UNI',name:'Uniswap',type:'crypto',regex:/(?:\$UNI\b|\bUniswap\b|\bUNI\s+(?:token|price|crypto|coin)\b)/i,color:'#0ea5b7',marketKey:'UNI' },
  { id:'ICP',symbol:'ICP',name:'Internet Computer',type:'crypto',regex:/\b(ICP|Internet Computer)\b/i,color:'#0ea5b7',marketKey:'ICP' },
  { id:'LTC',symbol:'LTC',name:'Litecoin',type:'crypto',regex:/\b(LTC|Litecoin)\b/i,color:'#92aada',marketKey:'LTC' },
  { id:'BCH',symbol:'BCH',name:'Bitcoin Cash',type:'crypto',regex:/\b(BCH|Bitcoin Cash)\b/i,color:'#1bb789',marketKey:'BCH' },
  { id: 'BTC', symbol: 'BTC', name: 'Bitcoin', type: 'crypto', regex: /\b(\$?BTC|Bitcoin|Satoshi)\b/i, color: '#f59e0b', marketKey: 'BTC' },
  { id: 'ETH', symbol: 'ETH', name: 'Ethereum', type: 'crypto', regex: /\b(\$?ETH|Ethereum|Ether)\b/i, color: '#6366f1', marketKey: 'ETH' },
  { id: 'SOL', symbol: 'SOL', name: 'Solana', type: 'crypto', regex: /\b(\$?SOL|Solana)\b/i, color: '#a855f7', marketKey: 'SOL' },
  { id: 'XRP', symbol: 'XRP', name: 'XRP', type: 'crypto', regex: /\b(\$?XRP|Ripple)\b/i, color: '#06b6d4', marketKey: 'XRP' },
  { id: 'DOGE', symbol: 'DOGE', name: 'Dogecoin', type: 'crypto', regex: /\b(\$?DOGE|Dogecoin)\b/i, color: '#eab308', marketKey: 'DOGE' },
  { id: 'ADA', symbol: 'ADA', name: 'Cardano', type: 'crypto', regex: /\b(\$?ADA|Cardano)\b/i, color: '#3b82f6', marketKey: 'ADA' },
  { id: 'BNB', symbol: 'BNB', name: 'BNB', type: 'crypto', regex: /\b(\$?BNB|Binance Coin)\b/i, color: '#facc15', marketKey: 'BNB' },
  { id: 'AVAX', symbol: 'AVAX', name: 'Avalanche', type: 'crypto', regex: /\b(\$?AVAX|Avalanche)\b/i, color: '#ef4444', marketKey: 'AVAX' },
  { id: 'LINK', symbol: 'LINK', name: 'Chainlink', type: 'crypto', regex: /(?:\$LINK\b|\bChainlink\b|\bLINK\s+(?:token|price|crypto|etf|oracle)\b)/i, color: '#2563eb', marketKey: 'LINK' },
  { id: 'NEAR', symbol: 'NEAR', name: 'NEAR Protocol', type: 'crypto', regex: /(?:\$NEAR\b|\bNEAR\s+Protocol\b|\bNEAR\s+(?:token|price|crypto|coin|network)\b)/i, color: '#00ec97', marketKey: 'NEAR' },
  { id: 'SUI', symbol: 'SUI', name: 'Sui', type: 'crypto', regex: /\b(\$?SUI|Sui Network)\b/i, color: '#0284c7', marketKey: 'SUI' },
  { id: 'PEPE', symbol: 'PEPE', name: 'Pepe', type: 'crypto', regex: /\b(\$?PEPE|Pepe Coin)\b/i, color: '#22c55e', marketKey: 'PEPE' },
  { id: 'SHIB', symbol: 'SHIB', name: 'Shiba Inu', type: 'crypto', regex: /\b(\$?SHIB|Shiba Inu)\b/i, color: '#f97316', marketKey: 'SHIB' },

  // Key Commodities
  { id: 'GOLD', symbol: 'GOLD', name: 'Gold Spot', type: 'commodity', regex: /\b(Gold|Bullion|XAU)\b/i, color: '#ca8a04', marketKey: 'GOLD' },
  { id: 'SILVER', symbol: 'SILVER', name: 'Silver Spot', type: 'commodity', regex: /\b(Silver|XAG)\b/i, color: '#94a3b8', marketKey: 'SILVER' },
  { id: 'OIL_CRUDE', symbol: 'OIL', name: 'Crude Oil', type: 'commodity', regex: /\b(Crude Oil|Oil|Brent|WTI|Petroleum|OPEC)\b/i, color: '#ea580c', marketKey: 'OIL_CRUDE' },
  { id: 'NAT_GAS', symbol: 'NATGAS', name: 'Natural Gas', type: 'commodity', regex: /\b(Natural Gas|NatGas|LNG)\b/i, color: '#0284c7', marketKey: 'NAT_GAS' },
  { id: 'COPPER', symbol: 'COPPER', name: 'Copper', type: 'commodity', regex: /\b(Copper)\b/i, color: '#d97706', marketKey: 'COPPER' },
  { id: 'URANIUM', symbol: 'URA', name: 'Uranium ETF', type: 'commodity', regex: /\b(Uranium|\$?URA)\b/i, color: '#10b981', marketKey: 'URANIUM' },

  // Top Equities & Tech
  { id: 'NVDA', symbol: 'NVDA', name: 'Nvidia', type: 'stock', regex: /\b(\$?NVDA|Nvidia)\b/i, color: '#16a34a', marketKey: 'NVDA' },
  { id: 'AAPL', symbol: 'AAPL', name: 'Apple', type: 'stock', regex: /\b(\$?AAPL|Apple(?:\s+Inc)?)\b/i, color: '#64748b', marketKey: 'AAPL' },
  { id: 'TSLA', symbol: 'TSLA', name: 'Tesla', type: 'stock', regex: /\b(\$?TSLA|Tesla)\b/i, color: '#e11d48', marketKey: 'TSLA' },
  { id: 'MSFT', symbol: 'MSFT', name: 'Microsoft', type: 'stock', regex: /\b(\$?MSFT|Microsoft)\b/i, color: '#0284c7', marketKey: 'MSFT' },
  { id: 'AMZN', symbol: 'AMZN', name: 'Amazon', type: 'stock', regex: /\b(\$?AMZN|Amazon)\b/i, color: '#f59e0b', marketKey: 'AMZN' },
  { id: 'GOOGL', symbol: 'GOOGL', name: 'Alphabet', type: 'stock', regex: /\b(\$?GOOGL?|Alphabet|Google)\b/i, color: '#dc2626', marketKey: 'GOOGL' },
  { id: 'META', symbol: 'META', name: 'Meta', type: 'stock', regex: /\b(\$?META|Meta\s+Platforms|Facebook)\b/i, color: '#2563eb', marketKey: 'META' },

  // Major Indices
  { id: 'SPY', symbol: 'S&P 500', name: 'S&P 500', type: 'index', regex: /\b(SPY|S&P ?500|SPX|Wall Street)\b/i, color: '#3b82f6', marketKey: 'SPY' },
  { id: 'QQQ', symbol: 'NASDAQ', name: 'Nasdaq 100', type: 'index', regex: /\b(Nasdaq|QQQ)\b/i, color: '#8b5cf6', marketKey: 'QQQ' },
  { id: 'DIA', symbol: 'DOW', name: 'Dow Jones', type: 'index', regex: /\b(Dow Jones|DJIA|DIA)\b/i, color: '#059669', marketKey: 'DIA' },
  { id: 'IWM', symbol: 'IWM', name: 'Russell 2000', type: 'index', regex: /\b(Russell\s*2000|Small[- ]Caps?|IWM)\b/i, color: '#7c3aed', marketKey: 'IWM' },
];

const PRICE_PLACEHOLDER = '—';

export const DEFAULT_TOKENS: Record<string, TickerToken> = {
  'BTC-USD': { symbol: 'BTC', name: 'Bitcoin', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'ETH-USD': { symbol: 'ETH', name: 'Ethereum', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'SOL-USD': { symbol: 'SOL', name: 'Solana', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'DOGE-USD': { symbol: 'DOGE', name: 'Dogecoin', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'XRP-USD': { symbol: 'XRP', name: 'XRP', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'NEAR-USD': { symbol: 'NEAR', name: 'NEAR Protocol', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
  'ADA-USD': { symbol: 'ADA', name: 'Cardano', price: 0, open24h: 0, change24h: 0, flash: null, formatted: PRICE_PLACEHOLDER },
};

export const INITIAL_CRYPTO_TAPE_QUOTES: TapeQuote[] = [
  { id: 'BTC', ticker: 'BTC', name: 'Bitcoin', badge: '₿', color: '#f59e0b', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Bitcoin-BTC' },
  { id: 'ETH', ticker: 'ETH', name: 'Ethereum', badge: 'Ξ', color: '#6366f1', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Ethereum-ETH' },
  { id: 'SOL', ticker: 'SOL', name: 'Solana', badge: '◎', color: '#a855f7', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Solana-SOL' },
  { id: 'XRP', ticker: 'XRP', name: 'XRP', badge: 'X', color: '#06b6d4', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/XRP-XRP' },
  { id: 'DOGE', ticker: 'DOGE', name: 'Dogecoin', badge: 'Ð', color: '#eab308', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Dogecoin-DOGE' },
  { id: 'ADA', ticker: 'ADA', name: 'Cardano', badge: 'A', color: '#3b82f6', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Cardano-ADA' },
  { id: 'BNB', ticker: 'BNB', name: 'BNB', badge: 'B', color: '#facc15', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/BNB-BNB' },
  { id: 'AVAX', ticker: 'AVAX', name: 'Avalanche', badge: 'AV', color: '#ef4444', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Avalanche-AVAX' },
  { id: 'LINK', ticker: 'LINK', name: 'Chainlink', badge: 'L', color: '#2563eb', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/Chainlink-LINK' },
  { id: 'NEAR', ticker: 'NEAR', name: 'NEAR Protocol', badge: 'N', color: '#00ec97', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://www.livecoinwatch.com/price/NEAR_Protocol-NEAR' },
];

export const INITIAL_TAPE_QUOTES: TapeQuote[] = [
  { id: 'SPY', ticker: 'SPY', name: 'S&P 500', badge: '500', color: '#2563eb', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/SPY' },
  { id: 'QQQ', ticker: 'QQQ', name: 'NASDAQ 100', badge: '100', color: '#0891b2', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/QQQ' },
  { id: 'DIA', ticker: 'DIA', name: 'Dow Jones', badge: '30', color: '#4f46e5', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/DIA' },
  { id: 'IWM', ticker: 'IWM', name: 'Russell 2000', badge: '2K', color: '#7c3aed', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/IWM' },
  { id: 'EWU', ticker: 'EWU', name: 'FTSE 100', badge: 'UK', color: '#0284c7', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/EWU' },
  { id: 'EWG', ticker: 'EWG', name: 'DAX 40', badge: 'DE', color: '#d97706', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/EWG' },
  { id: 'FEZ', ticker: 'FEZ', name: 'EURO STOXX 50', badge: 'EU', color: '#1d4ed8', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/FEZ' },
  { id: 'EWJ', ticker: 'EWJ', name: 'Nikkei 225', badge: 'JP', color: '#dc2626', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/EWJ' },
  { id: 'OIL_CRUDE', ticker: 'WTI', name: 'Crude Oil', badge: 'OIL', color: '#ea580c', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/CL=F' },
  { id: 'GOLD', ticker: 'XAU', name: 'Gold Spot', badge: 'AU', color: '#ca8a04', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/GC=F' },
  { id: 'SILVER', ticker: 'XAG', name: 'Silver Spot', badge: 'AG', color: '#94a3b8', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/SI=F' },
  { id: 'NVDA', ticker: 'NVDA', name: 'Nvidia Corp', badge: 'AI', color: '#16a34a', price: 0, change24h: 0, formatted: PRICE_PLACEHOLDER, url: 'https://finance.yahoo.com/quote/NVDA' },
];

export const DEFAULT_COMMODITIES: Record<string, CommodityItem> = {
  OIL_CRUDE: { name: 'Crude Oil', ticker: 'CL=F', symbol: 'WTI', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/bbl', formatted: PRICE_PLACEHOLDER },
  OIL_BRENT: { name: 'Brent Crude', ticker: 'BZ=F', symbol: 'BRENT', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/bbl', formatted: PRICE_PLACEHOLDER },
  GOLD: { name: 'Gold Spot', ticker: 'GC=F', symbol: 'GOLD', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/oz', formatted: PRICE_PLACEHOLDER },
  SILVER: { name: 'Silver Spot', ticker: 'SI=F', symbol: 'SILVER', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/oz', formatted: PRICE_PLACEHOLDER },
  NAT_GAS: { name: 'Natural Gas', ticker: 'NG=F', symbol: 'NATGAS', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/MMBtu', formatted: PRICE_PLACEHOLDER },
  COPPER: { name: 'Copper Spot', ticker: 'HG=F', symbol: 'COPPER', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'USD/lb', formatted: PRICE_PLACEHOLDER },
  URANIUM: { name: 'Uranium ETF', ticker: 'URA', symbol: 'URA', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'ETF', formatted: PRICE_PLACEHOLDER },
};

export const DEFAULT_STOCKS: Record<string, CommodityItem> = {
  SPY: { name: 'S&P 500 ETF', ticker: 'SPY', symbol: 'SPY', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'INDEX', formatted: PRICE_PLACEHOLDER },
  QQQ: { name: 'NASDAQ 100 ETF', ticker: 'QQQ', symbol: 'QQQ', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'TECH', formatted: PRICE_PLACEHOLDER },
  DIA: { name: 'Dow Jones ETF', ticker: 'DIA', symbol: 'DIA', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'INDEX', formatted: PRICE_PLACEHOLDER },
  IWM: { name: 'Russell 2000 ETF', ticker: 'IWM', symbol: 'IWM', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'SMALL', formatted: PRICE_PLACEHOLDER },
  NVDA: { name: 'Nvidia Corp', ticker: 'NVDA', symbol: 'NVDA', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  AAPL: { name: 'Apple Inc', ticker: 'AAPL', symbol: 'AAPL', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  MSFT: { name: 'Microsoft Corp', ticker: 'MSFT', symbol: 'MSFT', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  AMZN: { name: 'Amazon.com Inc', ticker: 'AMZN', symbol: 'AMZN', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  GOOGL: { name: 'Alphabet Inc', ticker: 'GOOGL', symbol: 'GOOGL', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  TSLA: { name: 'Tesla Inc', ticker: 'TSLA', symbol: 'TSLA', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
  META: { name: 'Meta Platforms', ticker: 'META', symbol: 'META', price: 0, open24h: 0, change24h: 0, flash: null, unit: 'EQUITY', formatted: PRICE_PLACEHOLDER },
};
