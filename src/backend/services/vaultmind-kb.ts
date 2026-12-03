export const VAULTMIND_KNOWLEDGE_BASE = `
VAULTMIND PLATFORM KNOWLEDGE BASE (AUTHORITATIVE REFERENCE):
1. Identity & Purpose:
   - VaultMind is a non-custodial, AI-powered crypto treasury intelligence platform built on Solana.
   - Core purpose: Give DAOs, startups, funds, and individual Solana treasuries real-time portfolio visibility, concentration & liquidity risk governance, drawdown stress testing, live market tracking, and grounded AI treasury analysis.
   - Strictly non-custodial & informational: VaultMind NEVER asks for private keys or seed phrases, NEVER executes autonomous swaps/trades/transfers, and its outputs are informational treasury analysis—never financial, investment, or legal advice.
   - Zero login required: All dashboard workspaces, analytics, simulator, policies, alerts, and AI copilot features work immediately with no user account or sign-in required.

2. Workspace Modules & Navigation:
   - Overview (/dashboard): Real-time KPI cards (Total Treasury Value, Top Asset Exposure, Stablecoin Reserve %, Compliant/Attention Policies), historical value curve (7D, 30D, 90D, 1Y), and full asset allocation breakdown.
   - Analytics (/dashboard/analytics): Allocation share breakdown, risk & volatility distribution (Minimal, Medium, High), stablecoin buffer evaluation, and 24h momentum telemetry.
   - Live Market (/dashboard/market and /market): Live CoinGecko 500+ coin market feed with search, price, 24h change, market cap, volume, and interactive asset chart inspection.
   - AI Treasury Copilot (/dashboard/assistant): Multi-turn treasury analyst grounded in live workspace state, active holdings, policies, alerts, and scenario presets.
   - Scenario Simulator (/dashboard/simulator): Interactive stress-test workbench with presets ("20% Bitcoin Pullback", "30% Solana Drawdown", "40% Solana Expansion", "Macro Risk-Off (-35%)") plus per-asset shock sliders to measure post-shock USD value, % drawdown, and policy resilience.
   - Policies & Alerts (/dashboard/policies): Create, enable/disable, evaluate, and remove Treasury Policies (categories: Concentration, Liquidity, Drawdown, Execution) and Smart Alerts (severities: info, warning, critical). Changes persist immediately in workspace storage.

3. Portfolio Modes & Solana Wallet Connection:
   - Demo Mode: Uses a simulated $1,248,420.00 4-asset Solana treasury (3,840 SOL at 53.67%, 312,500 USDC at 25.03%, 1.92 BTC at 14.83%, 23.4 ETH at 6.47%) along with default policies and alerts (SOL > 50% triggers an Attention flag).
   - Wallet Mode: Connects non-custodially via Phantom, Solflare, or Backpack. Connecting a wallet clears demo balances and loads live mainnet SOL + verified/unverified SPL token holdings priced via CoinGecko. If a connected wallet holds 0 SOL and 0 tokens, VaultMind reports $0.00 across 0 holdings honestly.
`.trim();

export interface WorkspaceSnapshotInput {
  mode?: string;
  timeframe?: string;
  timeframeDelta?: {pct?: number; usd?: number};
  wallet?: {
    status?: string;
    providerName?: string | null;
    shortAddress?: string | null;
    isLoadingPortfolio?: boolean;
    portfolioError?: string | null;
  };
  portfolio?: {
    totalValueUsd?: number;
    stablecoinReservePct?: number;
    hasNonZeroAssets?: boolean;
    topAsset?: {symbol?: string; allocationPct?: number; valueUsd?: number | null} | null;
    assets?: unknown[];
  };
  policies?: {
    compliantCount?: number;
    attentionCount?: number;
    totalCount?: number;
    items?: unknown[];
  };
  alerts?: {
    triggeredCount?: number;
    enabledCount?: number;
    totalCount?: number;
    items?: unknown[];
  };
  market?: {
    source?: string;
    updatedAt?: string | null;
    error?: string | null;
  };
  scenarioPresets?: unknown[];
}

export function buildWorkspaceContextSummary(
  workspaceContext: WorkspaceSnapshotInput | undefined,
  legacyPortfolioContext: unknown,
  legacyPolicies: unknown[],
): string {
  const ctx = workspaceContext ?? {};
  const portfolioObj =
    ctx.portfolio ??
    (typeof legacyPortfolioContext === 'object' && legacyPortfolioContext !== null
      ? (legacyPortfolioContext as WorkspaceSnapshotInput['portfolio'])
      : {});
  const policyItems = ctx.policies?.items ?? legacyPolicies ?? [];
  const alertItems = ctx.alerts?.items ?? [];

  const mode = ctx.mode ?? (legacyPortfolioContext as {mode?: string} | null)?.mode ?? 'demo';
  const wallet = ctx.wallet ?? {status: 'disconnected'};

  const summary = {
    activeWorkspaceMode: mode,
    timeframe: ctx.timeframe ?? '30D',
    timeframeDelta: ctx.timeframeDelta ?? null,
    wallet: {
      status: wallet.status ?? 'disconnected',
      providerName: wallet.providerName ?? null,
      shortAddress: wallet.shortAddress ?? null,
      isLoadingPortfolio: Boolean(wallet.isLoadingPortfolio),
      portfolioError: wallet.portfolioError ?? null,
    },
    portfolioMetrics: {
      totalValueUsd: portfolioObj?.totalValueUsd ?? 0,
      stablecoinReservePct: portfolioObj?.stablecoinReservePct ?? 0,
      hasNonZeroAssets: Boolean(
        portfolioObj?.hasNonZeroAssets ?? ((portfolioObj?.assets?.length ?? 0) > 0),
      ),
      topAsset: portfolioObj?.topAsset ?? null,
      assets: portfolioObj?.assets ?? [],
    },
    treasuryPolicies: {
      total: ctx.policies?.totalCount ?? policyItems.length,
      compliant: ctx.policies?.compliantCount ?? null,
      attention: ctx.policies?.attentionCount ?? null,
      rules: policyItems,
    },
    smartAlerts: {
      total: ctx.alerts?.totalCount ?? alertItems.length,
      triggered: ctx.alerts?.triggeredCount ?? null,
      enabled: ctx.alerts?.enabledCount ?? null,
      rules: alertItems,
    },
    liveMarketFeed: ctx.market ?? {source: 'demo-reference'},
    availableScenarioPresets: ctx.scenarioPresets ?? [],
  };

  return JSON.stringify(summary, null, 2);
}
