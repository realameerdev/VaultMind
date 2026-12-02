export type TimeframeKey = '7D' | '30D' | '90D' | '1Y';

export type PortfolioMode = 'demo' | 'wallet';

export interface TreasuryAsset {
  id: string;
  symbol: 'SOL' | 'USDC' | 'BTC' | 'ETH' | string;
  name: string;
  chain: string;
  balance: number;
  priceUsd: number | null;
  valueUsd: number | null;
  allocationPct: number;
  change24hPct: number | null;
  volatility: 'Minimal' | 'Medium' | 'High';
  color: string;
  coingeckoId: string | null;
  pricingAvailable?: boolean;
  verifiedToken?: boolean;
  mintAddress?: string;
}

export interface WalletPortfolioResponse {
  address: string;
  network: 'mainnet-beta';
  retrievedAt: string;
  totalValueUsd: number | null;
  weighted24hChangePct: number | null;
  stablecoinReservePct: number;
  pricedAssetCount: number;
  unpricedAssetCount: number;
  marketDataSource: 'coingecko-live' | 'unavailable';
  marketDataUpdatedAt: string | null;
  marketDataError: string | null;
  assets: {
    id: string;
    mintAddress: string;
    symbol: string;
    name: string;
    chain: string;
    balance: number;
    decimals: number;
    priceUsd: number | null;
    valueUsd: number | null;
    allocationPct: number;
    change24hPct: number | null;
    volatility: 'Minimal' | 'Medium' | 'High';
    color: string;
    coingeckoId: string | null;
    pricingAvailable: boolean;
    verifiedToken: boolean;
  }[];
}

export interface HistoryPoint {
  label: string;
  value: number;
}

export interface TreasuryPolicy {
  id: string;
  title: string;
  category: 'Concentration' | 'Liquidity' | 'Drawdown' | 'Execution';
  ruleSummary: string;
  thresholdValue: number;
  unit: '%';
  currentValue: number;
  enabled: boolean;
  status: 'Compliant' | 'Attention';
}

export interface SmartAlert {
  id: string;
  title: string;
  condition: string;
  assetSymbol: string;
  severity: 'info' | 'warning' | 'critical';
  enabled: boolean;
  triggered: boolean;
  lastChecked: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sourceLabel?: string;
  highlights?: {label: string; value: string; tone?: 'positive' | 'warning' | 'neutral'}[];
}

export interface ScenarioPreset {
  id: string;
  name: string;
  description: string;
  shocks: Record<string, number>;
}

export interface CoinGeckoPriceEntry {
  usd: number;
  usd_24h_change?: number;
  usd_market_cap?: number;
}

export interface LiveMarketState {
  source: 'coingecko-live' | 'demo-reference';
  updatedAt: string | null;
  prices: Record<string, CoinGeckoPriceEntry> | null;
  error: string | null;
}

export type KnownSolanaProviderId = 'phantom' | 'solflare' | 'backpack' | 'mwa';
export type SolanaProviderId = KnownSolanaProviderId | (string & {});

export type WalletLifecycleStep =
  | 'disconnected'
  | 'wallet_selected'
  | 'request_initiated'
  | 'waiting_for_authorization'
  | 'authorization_approved'
  | 'wallet_connected'
  | 'error';

export interface WalletProviderInfo {
  id: SolanaProviderId;
  name: string;
  subtitle: string;
  installed: boolean;
  isStandardExtra?: boolean;
  connectionMethod:
    | 'injected'
    | 'wallet-standard'
    | 'mobile-mwa'
    | 'mobile-deeplink'
    | 'mobile-browse'
    | 'unavailable';
  installUrl: string;
  mobileBrowseUrl: string;
}

export interface WalletConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  lifecycleStep: WalletLifecycleStep;
  providerId: SolanaProviderId | null;
  providerName: string | null;
  connectionType: 'extension' | 'wallet-standard' | 'mobile-mwa' | 'mobile-deeplink' | null;
  publicKey: string | null;
  shortAddress: string | null;
  solBalance: number | null;
  errorMessage: string | null;
  canOfferDeeplinkFallback?: boolean;
  pendingDeeplinkUrl?: string | null;
  pendingCustomSchemeUrl?: string | null;
}

export interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  total_volume: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_change_percentage_24h: number | null;
  circulating_supply: number | null;
  last_updated: string | null;
}

export interface MarketCoinsResponse {
  source: 'coingecko-live' | 'unavailable';
  cached: boolean;
  stale: boolean;
  updatedAt: string | null;
  total: number;
  coins: MarketCoin[];
  error: string | null;
}
