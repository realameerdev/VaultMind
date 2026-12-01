import {
  HistoryPoint,
  ScenarioPreset,
  SmartAlert,
  TimeframeKey,
  TreasuryAsset,
  TreasuryPolicy,
} from '../models/treasury.models';

export const DEMO_TREASURY_ASSETS: TreasuryAsset[] = [
  {
    id: 'solana',
    symbol: 'SOL',
    name: 'Solana',
    chain: 'Solana Native',
    balance: 3840,
    priceUsd: 174.5,
    valueUsd: 670080,
    allocationPct: 53.67,
    change24hPct: 4.12,
    volatility: 'High',
    color: '#10B981',
    coingeckoId: 'solana',
  },
  {
    id: 'usd-coin',
    symbol: 'USDC',
    name: 'USD Coin',
    chain: 'Solana SPL',
    balance: 312500,
    priceUsd: 1.0,
    valueUsd: 312500,
    allocationPct: 25.03,
    change24hPct: 0.01,
    volatility: 'Minimal',
    color: '#38BDF8',
    coingeckoId: 'usd-coin',
  },
  {
    id: 'bitcoin',
    symbol: 'BTC',
    name: 'Wrapped Bitcoin',
    chain: 'Solana Portal',
    balance: 1.92,
    priceUsd: 96400.0,
    valueUsd: 185088,
    allocationPct: 14.83,
    change24hPct: 1.85,
    volatility: 'Medium',
    color: '#F59E0B',
    coingeckoId: 'bitcoin',
  },
  {
    id: 'ethereum',
    symbol: 'ETH',
    name: 'Wrapped Ether',
    chain: 'Solana Portal',
    balance: 23.4,
    priceUsd: 3450.94,
    valueUsd: 80752,
    allocationPct: 6.47,
    change24hPct: -0.74,
    volatility: 'Medium',
    color: '#818CF8',
    coingeckoId: 'ethereum',
  },
];

export const DEMO_TOTAL_VALUE = 1248420;

export const DEMO_HISTORY_SERIES: Record<TimeframeKey, HistoryPoint[]> = {
  '7D': [
    {label: 'Nov 25', value: 1184200},
    {label: 'Nov 26', value: 1196500},
    {label: 'Nov 27', value: 1189100},
    {label: 'Nov 28', value: 1211800},
    {label: 'Nov 29', value: 1226400},
    {label: 'Nov 30', value: 1235900},
    {label: 'Dec 01', value: 1248420},
  ],
  '30D': [
    {label: 'Nov 02', value: 1087300},
    {label: 'Nov 06', value: 1104800},
    {label: 'Nov 10', value: 1092400},
    {label: 'Nov 14', value: 1138600},
    {label: 'Nov 18', value: 1164200},
    {label: 'Nov 22', value: 1191000},
    {label: 'Nov 26', value: 1214500},
    {label: 'Dec 01', value: 1248420},
  ],
  '90D': [
    {label: 'Sep 05', value: 942000},
    {label: 'Sep 19', value: 981500},
    {label: 'Oct 03', value: 1018400},
    {label: 'Oct 17', value: 1054200},
    {label: 'Oct 31', value: 1096800},
    {label: 'Nov 14', value: 1158300},
    {label: 'Nov 24', value: 1208700},
    {label: 'Dec 01', value: 1248420},
  ],
  '1Y': [
    {label: 'Jan', value: 745000},
    {label: 'Mar', value: 862000},
    {label: 'May', value: 910400},
    {label: 'Jul', value: 884200},
    {label: 'Sep', value: 978600},
    {label: 'Oct', value: 1089000},
    {label: 'Nov', value: 1192400},
    {label: 'Dec', value: 1248420},
  ],
};

export const DEMO_TIMEFRAME_DELTAS: Record<TimeframeKey, {pct: number; usd: number}> = {
  '7D': {pct: 5.42, usd: 64220},
  '30D': {pct: 14.82, usd: 161120},
  '90D': {pct: 32.53, usd: 306420},
  '1Y': {pct: 67.57, usd: 503420},
};

export const DEFAULT_DEMO_POLICIES: TreasuryPolicy[] = [
  {
    id: 'pol-concentration',
    title: 'Single-Asset Concentration Cap',
    category: 'Concentration',
    ruleSummary: 'Flag when any single non-stablecoin asset exceeds 50% of total treasury.',
    thresholdValue: 50,
    unit: '%',
    currentValue: 53.67,
    enabled: true,
    status: 'Attention',
  },
  {
    id: 'pol-liquidity',
    title: 'Minimum Stablecoin Reserve',
    category: 'Liquidity',
    ruleSummary: 'Maintain at least 20% of treasury value in liquid USDC reserves.',
    thresholdValue: 20,
    unit: '%',
    currentValue: 25.03,
    enabled: true,
    status: 'Compliant',
  },
  {
    id: 'pol-drawdown',
    title: 'Rolling 7-Day Drawdown Limit',
    category: 'Drawdown',
    ruleSummary: 'Alert treasury signers if total portfolio value drops more than 12% in 7 days.',
    thresholdValue: 12,
    unit: '%',
    currentValue: 0,
    enabled: true,
    status: 'Compliant',
  },
  {
    id: 'pol-execution',
    title: 'Multi-Signer Threshold Review',
    category: 'Execution',
    ruleSummary: 'Require explicit wallet signature review for transfers above 5% of treasury.',
    thresholdValue: 5,
    unit: '%',
    currentValue: 0,
    enabled: true,
    status: 'Compliant',
  },
];

export const DEFAULT_DEMO_ALERTS: SmartAlert[] = [
  {
    id: 'alt-sol-cap',
    title: 'SOL Concentration Above 50% Policy',
    condition: 'SOL allocation > 50.0%',
    assetSymbol: 'SOL',
    severity: 'warning',
    enabled: true,
    triggered: true,
    lastChecked: 'Simulated · Just now',
  },
  {
    id: 'alt-usdc-floor',
    title: 'Stablecoin Liquidity Floor',
    condition: 'USDC allocation < 20.0%',
    assetSymbol: 'USDC',
    severity: 'critical',
    enabled: true,
    triggered: false,
    lastChecked: 'Simulated · Just now',
  },
  {
    id: 'alt-btc-swing',
    title: 'Bitcoin Volatility Watch',
    condition: 'BTC 24h move >= 8.0%',
    assetSymbol: 'BTC',
    severity: 'info',
    enabled: true,
    triggered: false,
    lastChecked: 'Simulated · Just now',
  },
];

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'btc-20-decline',
    name: '20% Bitcoin Pullback',
    description: 'Models a -20% BTC correction with correlated -24% SOL and -18% ETH beta.',
    shocks: {SOL: -24, USDC: 0, BTC: -20, ETH: -18},
  },
  {
    id: 'sol-30-stress',
    name: '30% Solana Drawdown',
    description: 'Isolated Solana ecosystem volatility stress test with stablecoins flat.',
    shocks: {SOL: -30, USDC: 0, BTC: -6, ETH: -8},
  },
  {
    id: 'sol-rally',
    name: '40% Solana Expansion',
    description: 'Bullish liquidity rotation pushing SOL higher and increasing concentration.',
    shocks: {SOL: 40, USDC: 0, BTC: 15, ETH: 18},
  },
  {
    id: 'broad-risk-off',
    name: 'Macro Risk-Off (-35%)',
    description: 'Severe market contraction across all non-stablecoin digital assets.',
    shocks: {SOL: -38, USDC: 0, BTC: -32, ETH: -35},
  },
];

export interface SimulatedPromptMatch {
  prompt: string;
  content: string;
  highlights: {label: string; value: string; tone?: 'positive' | 'warning' | 'neutral'}[];
}

export const SIMULATED_ASSISTANT_PROMPTS: SimulatedPromptMatch[] = [
  {
    prompt: 'Analyze my portfolio.',
    content:
      'Your simulated treasury totals $1,248,420.00 across 4 Solana-based assets. Non-stablecoin exposure represents 74.97% ($935,920), anchored by SOL at 53.67%. Liquid USDC stands at $312,500 (25.03%), which satisfies your 20% operational reserve policy. One policy item needs review: SOL has drifted 3.67 percentage points above your 50% single-asset cap following recent gains.',
    highlights: [
      {label: 'Total Treasury', value: '$1,248,420', tone: 'neutral'},
      {label: 'Liquid USDC Reserve', value: '25.03%', tone: 'positive'},
      {label: 'SOL Policy Drift', value: '+3.67% over cap', tone: 'warning'},
    ],
  },
  {
    prompt: 'Am I too exposed to SOL?',
    content:
      'SOL accounts for $670,080 (53.67%) of your demo treasury, exceeding your 50.0% Single-Asset Concentration Cap. In a -30% SOL pullback, portfolio value would contract by -$201,024 (-16.10%). If you want to bring SOL back inside policy without exiting the ecosystem, trimming roughly $45,870 (approx. 263 SOL) into USDC would restore SOL to 50.0% and raise liquid reserves to 28.7%.',
    highlights: [
      {label: 'Current SOL Share', value: '53.67%', tone: 'warning'},
      {label: '-30% SOL Impact', value: '-$201,024', tone: 'warning'},
      {label: 'Rebalance Delta', value: '~263 SOL to USDC', tone: 'neutral'},
    ],
  },
  {
    prompt: 'Simulate a 20% Bitcoin decline.',
    content:
      'In a simulated 20% Bitcoin decline alone, your 1.92 BTC position drops by -$37,017.60 (from $185,088 to $148,070.40), lowering total treasury value to $1,211,402.40 (-2.97%). Factoring typical historical beta (-24% SOL, -18% ETH) alongside a -20% BTC move, projected treasury value is $1,036,048.00 (-17.01%), while your $312,500 USDC buffer remains intact at 30.16% of post-shock value.',
    highlights: [
      {label: 'Direct BTC Impact', value: '-$37,018 (-2.97%)', tone: 'warning'},
      {label: 'Correlated Shock', value: '$1,036,048 (-17.01%)', tone: 'warning'},
      {label: 'USDC Cushion', value: '$312,500 (Unchanged)', tone: 'positive'},
    ],
  },
  {
    prompt: 'Explain my portfolio allocation.',
    content:
      'Your simulated allocation balances high-beta ecosystem exposure with liquid runway: 53.67% SOL ($670,080) as primary network conviction, 25.03% USDC ($312,500) for near-term liquidity and dry powder, 14.83% BTC ($185,088) as lower-beta crypto reserve, and 6.47% ETH ($80,752) for cross-ecosystem diversification. Stablecoin reserves cover over 12 months of a hypothetical $25,000 monthly burn.',
    highlights: [
      {label: 'Growth Layer (SOL)', value: '53.67%', tone: 'neutral'},
      {label: 'Liquidity Layer (USDC)', value: '25.03%', tone: 'positive'},
      {label: 'Core Hedges (BTC/ETH)', value: '21.30%', tone: 'neutral'},
    ],
  },
  {
    prompt: 'Create a risk alert.',
    content:
      'Suggested alert rule prepared for your demo policy set: "SOL Concentration Threshold — Notify when SOL exceeds 55% of treasury or drops 15% over 48 hours." Because your current SOL share is 53.67%, this rule leaves a 1.33% buffer before triggering. You can customize and activate alert rules directly in the Policies & Alerts workspace inside the dashboard.',
    highlights: [
      {label: 'Rule Target', value: 'SOL Allocation / Volatility', tone: 'neutral'},
      {label: 'Trigger Condition', value: '> 55% or -15% / 48h', tone: 'warning'},
      {label: 'Execution Mode', value: 'Notify Only (Non-Custodial)', tone: 'positive'},
    ],
  },
];
