import { CatalystEvent } from '../types';

export function formatTimeAgo(date: Date): string {
  if (!(date.getTime() > 0)) return 'Time unavailable';
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0 || isNaN(diffMs)) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Reference cadence for recurring macro / crypto events.
 *
 * IMPORTANT: these are NOT live calendar dates. Hatty's News does not ingest a real
 * economic calendar, so this list describes how often each event type usually lands
 * instead of inventing a precise timestamp and counting down to it. Do not add a
 * `date` field back here unless the date comes from a real calendar source.
 */
export function getUpcomingCatalysts(): CatalystEvent[] {
  return [
    {
      id: 'cat-cpi',
      title: 'U.S. CPI Inflation Report (YoY & Core MoM)',
      category: 'macro',
      categoryLabel: 'MACRO / FED',
      cadence: 'Monthly',
      typicalWindow: 'Usually 08:30 ET, mid-month',
      impact: 'HIGH',
      impactNote: 'The primary inflation gauge driving Federal Reserve rate-cut expectations, USD strength, and risk-asset volatility across stocks and Bitcoin.',
    },
    {
      id: 'cat-etf-flows',
      title: 'Spot BTC & ETH ETF Net Flow Settlement',
      category: 'crypto',
      categoryLabel: 'CRYPTO & ETF',
      cadence: 'Daily, weekly summaries',
      typicalWindow: 'Issuer flow data after the U.S. close',
      impact: 'HIGH',
      impactNote: 'Institutional spot ETF creations and redemptions are the most-watched proxy for allocator demand.',
    },
    {
      id: 'cat-jobless',
      title: 'U.S. Initial Jobless Claims & Labor Market Pulse',
      category: 'macro',
      categoryLabel: 'MACRO / FED',
      cadence: 'Weekly',
      typicalWindow: 'Thursdays, 08:30 ET',
      impact: 'MEDIUM',
      impactNote: 'High-frequency read on U.S. labor-market cooling or resilience ahead of the next FOMC decision.',
    },
    {
      id: 'cat-unlocks',
      title: 'Token Unlocks & Vesting Cliffs',
      category: 'crypto',
      categoryLabel: 'CRYPTO & ETF',
      cadence: 'Per protocol schedule',
      typicalWindow: 'Varies by token contract',
      impact: 'MEDIUM',
      impactNote: 'Cliff and linear vesting unlocks across major protocols; watched for spot liquidity absorption.',
    },
    {
      id: 'cat-fomc',
      title: 'Federal Reserve FOMC Decision & Chair Remarks',
      category: 'macro',
      categoryLabel: 'MACRO / FED',
      cadence: '8 meetings a year',
      typicalWindow: 'Decision 14:00 ET, press conference 14:30 ET',
      impact: 'HIGH',
      impactNote: 'Rate trajectory, balance-sheet pace, and liquidity outlook for every risk asset.',
    },
    {
      id: 'cat-nvda-ai',
      title: 'Big Tech & AI Semiconductor Earnings',
      category: 'earnings',
      categoryLabel: 'TECH & EARNINGS',
      cadence: 'Quarterly',
      typicalWindow: 'Post-close during earnings season',
      impact: 'HIGH',
      impactNote: 'Hyperscaler AI capex and data-center GPU guidance — a key driver for the NASDAQ 100, S&P 500 and AI-crypto tokens.',
    },
    {
      id: 'cat-eth-upgrade',
      title: 'Ethereum Core Dev Calls & Network Upgrades',
      category: 'crypto',
      categoryLabel: 'CRYPTO & ETF',
      cadence: 'Roughly bi-weekly calls',
      typicalWindow: 'AllCoreDevs, 14:00 UTC',
      impact: 'MEDIUM',
      impactNote: 'Client-specification decisions on blob throughput, L2 fee reduction and the next hard fork.',
    },
    {
      id: 'cat-g7-energy',
      title: 'G7 / OPEC+ Energy, Trade & Geopolitical Meetings',
      category: 'geopolitics',
      categoryLabel: 'GEOPOLITICS',
      cadence: 'As scheduled',
      typicalWindow: 'Announced ad hoc by organisers',
      impact: 'HIGH',
      impactNote: 'Crude production quotas, shipping-corridor security, and strategic mineral supply policy.',
    },
  ];
}
