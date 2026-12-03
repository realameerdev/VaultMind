import {isPlatformBrowser} from '@angular/common';
import {
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_DEMO_ALERTS,
  DEFAULT_DEMO_POLICIES,
  DEMO_HISTORY_SERIES,
  DEMO_TIMEFRAME_DELTAS,
  DEMO_TREASURY_ASSETS,
  SCENARIO_PRESETS,
  SIMULATED_ASSISTANT_PROMPTS,
} from '../data/demo-treasury.data';
import {
  ChatMessage,
  CoinGeckoPriceEntry,
  HistoryPoint,
  LiveMarketState,
  PortfolioMode,
  SmartAlert,
  TimeframeKey,
  TreasuryAsset,
  TreasuryPolicy,
  WalletPortfolioResponse,
} from '../models/treasury.models';
import {FirebaseService, OperationType, handleFirestoreError} from './firebase';
import {WalletService} from './wallet';

const DEMO_POLICIES_STORAGE_KEY = 'vaultmind_demo_policies_v1';
const DEMO_ALERTS_STORAGE_KEY = 'vaultmind_demo_alerts_v1';
const WALLET_POLICIES_PREFIX = 'vaultmind_wallet_policies_v1_';
const WALLET_ALERTS_PREFIX = 'vaultmind_wallet_alerts_v1_';
const CLOUD_SEEDED_PREFIX = 'vaultmind_cloud_seeded_v1_';
const WORKSPACE_ID_STORAGE_KEY = 'vaultmind_workspace_id_v1';
const WORKSPACE_ID_REGEX = /^[a-zA-Z0-9_-]{24,128}$/;

interface ScopedPolicy extends TreasuryPolicy {
  walletAddress: string;
}

interface ScopedAlert extends SmartAlert {
  walletAddress: string;
}

@Injectable({providedIn: 'root'})
export class TreasuryService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly wallet = inject(WalletService);
  private readonly firebase = inject(FirebaseService);

  private lastSyncedWalletAddress: string | null = null;
  private inflightPortfolioAddress: string | null = null;

  private activeWorkspaceId: string | null = null;
  private policiesUnsub: Unsubscribe | null = null;
  private alertsUnsub: Unsubscribe | null = null;
  private policiesSnapshotReady = false;
  private alertsSnapshotReady = false;
  private seededThisSessionForWorkspace: string | null = null;

  private readonly cloudPolicies = signal<ScopedPolicy[]>([]);
  private readonly cloudAlerts = signal<ScopedAlert[]>([]);

  readonly mode = signal<PortfolioMode>('demo');
  readonly timeframe = signal<TimeframeKey>('30D');
  readonly policies = signal<TreasuryPolicy[]>(DEFAULT_DEMO_POLICIES);
  readonly alerts = signal<SmartAlert[]>(DEFAULT_DEMO_ALERTS);

  readonly walletPortfolio = signal<WalletPortfolioResponse | null>(null);
  readonly isLoadingWalletPortfolio = signal(false);
  readonly walletPortfolioError = signal<string | null>(null);

  readonly liveMarket = signal<LiveMarketState>({
    source: 'demo-reference',
    updatedAt: null,
    prices: null,
    error: null,
  });
  readonly isLoadingMarket = signal(false);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.hydrateDemoState();

      effect(() => {
        const w = this.wallet.state();
        if (w.status === 'connected' && w.publicKey) {
          if (this.lastSyncedWalletAddress !== w.publicKey) {
            this.lastSyncedWalletAddress = w.publicKey;
            this.mode.set('wallet');
            this.walletPortfolio.set(null);
            this.walletPortfolioError.set(null);
            this.refreshScopedRules();
            void this.loadWalletPortfolio(w.publicKey);
            if (this.isCloudWritable()) {
              void this.updateWorkspaceModeInCloud('wallet');
            }
          } else if (this.mode() !== 'wallet') {
            this.mode.set('wallet');
            this.refreshScopedRules();
          }
        } else if (w.status === 'disconnected') {
          if (this.lastSyncedWalletAddress !== null) {
            this.lastSyncedWalletAddress = null;
            this.clearWalletPortfolio();
            this.mode.set('demo');
            this.refreshScopedRules();
            if (this.isCloudWritable()) {
              void this.updateWorkspaceModeInCloud('demo');
            }
          }
        }
      });

      if (this.firebase.db) {
        void this.initAuthFreeWorkspace();
      }

      this.destroyRef.onDestroy(() => {
        this.detachCloudListeners();
      });
    }
  }

  readonly activeAssets = computed<TreasuryAsset[]>(() => {
    if (this.mode() === 'wallet' || this.wallet.state().status === 'connected') {
      const portfolio = this.walletPortfolio();
      if (!portfolio) {
        return [];
      }
      return portfolio.assets
        .filter((a) => a.balance > 0)
        .map((a) => ({
          id: a.id,
          symbol: a.symbol,
          name: a.name,
          chain: a.chain,
          balance: a.balance,
          priceUsd: a.priceUsd,
          valueUsd: a.valueUsd,
          allocationPct: a.allocationPct,
          change24hPct: a.change24hPct,
          volatility: a.volatility,
          color: a.color,
          coingeckoId: a.coingeckoId,
          pricingAvailable: a.pricingAvailable,
          verifiedToken: a.verifiedToken,
          mintAddress: a.mintAddress,
        }));
    }

    return DEMO_TREASURY_ASSETS;
  });

  readonly hasNonZeroAssets = computed(() =>
    this.activeAssets().some((a) => a.balance > 0),
  );

  readonly totalValueUsd = computed(() => {
    if (this.mode() === 'wallet' || this.wallet.state().status === 'connected') {
      const portfolio = this.walletPortfolio();
      if (!portfolio) {
        return 0;
      }
      return portfolio.totalValueUsd ?? 0;
    }
    return this.activeAssets().reduce((sum, asset) => sum + (asset.valueUsd ?? 0), 0);
  });

  readonly stablecoinReservePct = computed(() => {
    if (this.mode() === 'wallet' || this.wallet.state().status === 'connected') {
      const portfolio = this.walletPortfolio();
      return portfolio ? portfolio.stablecoinReservePct : 0;
    }
    const total = this.totalValueUsd();
    if (total <= 0) return 0;
    const stable = this.activeAssets()
      .filter((a) => (a.symbol === 'USDC' || a.symbol === 'USDT') && a.valueUsd !== null)
      .reduce((sum, a) => sum + (a.valueUsd ?? 0), 0);
    return Number(((stable / total) * 100).toFixed(2));
  });

  readonly topAsset = computed<TreasuryAsset | null>(() => {
    const nonZero = this.activeAssets().filter((a) => a.balance > 0);
    if (nonZero.length === 0) return null;
    const sorted = [...nonZero].sort(
      (a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1),
    );
    return sorted[0] ?? null;
  });

  readonly historySeries = computed<HistoryPoint[]>(() => {
    if (this.mode() === 'wallet' || this.wallet.state().status === 'connected') {
      const current = this.totalValueUsd();
      return [
        {label: 'Start', value: current},
        {label: 'Now', value: current},
      ];
    }
    return DEMO_HISTORY_SERIES[this.timeframe()];
  });

  readonly timeframeDelta = computed(() => {
    if (this.mode() === 'wallet' || this.wallet.state().status === 'connected') {
      return {pct: this.walletPortfolio()?.weighted24hChangePct ?? 0, usd: 0};
    }
    return DEMO_TIMEFRAME_DELTAS[this.timeframe()];
  });

  readonly compliantPolicyCount = computed(
    () => this.policies().filter((p) => p.enabled && p.status === 'Compliant').length,
  );

  readonly attentionPolicyCount = computed(
    () => this.policies().filter((p) => p.enabled && p.status === 'Attention').length,
  );

  setMode(mode: PortfolioMode): void {
    if (this.wallet.isConnected() && mode === 'demo') {
      this.mode.set('wallet');
      return;
    }
    this.mode.set(mode);
    this.refreshScopedRules();
    if (this.isCloudWritable()) {
      void this.updateWorkspaceModeInCloud(mode);
    }
  }

  setTimeframe(tf: TimeframeKey): void {
    this.timeframe.set(tf);
  }

  async loadWalletPortfolio(address: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !address) return;
    if (this.inflightPortfolioAddress === address && this.isLoadingWalletPortfolio()) {
      return;
    }

    this.inflightPortfolioAddress = address;
    this.isLoadingWalletPortfolio.set(true);
    this.walletPortfolioError.set(null);

    try {
      const res = await fetch(`/api/solana/portfolio/${encodeURIComponent(address)}`);
      const body = (await res.json().catch(() => ({}))) as Partial<WalletPortfolioResponse> & {
        error?: string;
      };

      if (!res.ok) {
        this.walletPortfolioError.set(
          body.error || 'Unable to load your wallet balances right now. Please try again.',
        );
        return;
      }

      this.walletPortfolio.set(body as WalletPortfolioResponse);
      if (body.marketDataSource === 'coingecko-live') {
        await this.refreshMarketPrices();
      }
    } catch {
      this.walletPortfolioError.set(
        'Network error while loading wallet balances. Please try again.',
      );
    } finally {
      if (this.inflightPortfolioAddress === address) {
        this.inflightPortfolioAddress = null;
      }
      this.isLoadingWalletPortfolio.set(false);
    }
  }

  clearWalletPortfolio(): void {
    this.walletPortfolio.set(null);
    this.walletPortfolioError.set(null);
    this.isLoadingWalletPortfolio.set(false);
  }

  async refreshMarketPrices(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoadingMarket.set(true);
    try {
      const res = await fetch('/api/market/prices');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {error?: string; message?: string};
        this.liveMarket.set({
          source: 'demo-reference',
          updatedAt: null,
          prices: null,
          error: body.error || body.message || 'Live market prices are temporarily unavailable.',
        });
        return;
      }
      const data = (await res.json()) as {
        source: 'coingecko-live' | 'unavailable';
        updatedAt?: string;
        prices: Record<string, CoinGeckoPriceEntry> | null;
        error?: string;
        message?: string;
      };
      if (data.source === 'coingecko-live' && data.prices) {
        this.liveMarket.set({
          source: 'coingecko-live',
          updatedAt: data.updatedAt ?? new Date().toISOString(),
          prices: data.prices,
          error: null,
        });
      } else {
        this.liveMarket.set({
          source: 'demo-reference',
          updatedAt: null,
          prices: null,
          error: data.error ?? data.message ?? 'Live market prices are temporarily unavailable.',
        });
      }
    } catch {
      this.liveMarket.set({
        source: 'demo-reference',
        updatedAt: null,
        prices: null,
        error: 'Unable to update market prices right now.',
      });
    } finally {
      this.isLoadingMarket.set(false);
    }
  }

  togglePolicy(id: string): void {
    const target = this.policies().find((p) => p.id === id);
    if (!target) return;
    const nextEnabled = !target.enabled;

    this.policies.update((list) =>
      list.map((p) => (p.id === id ? {...p, enabled: nextEnabled} : p)),
    );
    this.persistLocalState();

    if (this.isCloudWritable() && this.cloudPolicies().some((p) => p.id === id)) {
      void this.updatePolicyEnabledInCloud(id, nextEnabled);
    }
  }

  addPolicy(input: {
    title: string;
    category: TreasuryPolicy['category'];
    ruleSummary: string;
    thresholdValue: number;
  }): void {
    const topPct = this.topAsset()?.allocationPct ?? 0;
    const stablePct = this.stablecoinReservePct();
    let currentValue = 0;
    let status: TreasuryPolicy['status'] = 'Compliant';
    const clampedThreshold = this.clampNumber(input.thresholdValue, 1, 100);

    if (input.category === 'Concentration') {
      currentValue = this.clampNumber(topPct, 0, 100);
      status = topPct > clampedThreshold ? 'Attention' : 'Compliant';
    } else if (input.category === 'Liquidity') {
      currentValue = this.clampNumber(stablePct, 0, 100);
      status = stablePct < clampedThreshold ? 'Attention' : 'Compliant';
    }

    const id = `pol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newPolicy: TreasuryPolicy = {
      id,
      title: this.clampString(input.title, 2, 120, 'Treasury Policy'),
      category: input.category,
      ruleSummary: this.clampString(input.ruleSummary, 3, 300, 'Portfolio guardrail rule'),
      thresholdValue: clampedThreshold,
      unit: '%',
      currentValue,
      enabled: true,
      status,
    };

    this.policies.update((list) => [newPolicy, ...list]);
    this.persistLocalState();

    if (this.isCloudWritable()) {
      void this.createPolicyInCloud(newPolicy, this.activeWalletScope());
    }
  }

  deletePolicy(id: string): void {
    this.policies.update((list) => list.filter((p) => p.id !== id));
    this.persistLocalState();

    if (this.isCloudWritable() && this.cloudPolicies().some((p) => p.id === id)) {
      void this.deletePolicyInCloud(id);
    }
  }

  toggleAlert(id: string): void {
    const target = this.alerts().find((a) => a.id === id);
    if (!target) return;
    const nextEnabled = !target.enabled;

    this.alerts.update((list) =>
      list.map((a) => (a.id === id ? {...a, enabled: nextEnabled} : a)),
    );
    this.persistLocalState();

    if (this.isCloudWritable() && this.cloudAlerts().some((a) => a.id === id)) {
      void this.updateAlertEnabledInCloud(id, nextEnabled);
    }
  }

  addAlert(input: {
    title: string;
    condition: string;
    assetSymbol: string;
    severity: SmartAlert['severity'];
  }): void {
    const id = `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const alert: SmartAlert = {
      id,
      title: this.clampString(input.title, 2, 120, 'Smart Alert'),
      condition: this.clampString(input.condition, 2, 200, 'Threshold alert'),
      assetSymbol: this.clampString(input.assetSymbol, 1, 24, 'SOL'),
      severity: input.severity,
      enabled: true,
      triggered: false,
      lastChecked: this.mode() === 'demo' ? 'Simulated · Just now' : 'Configured · Ready',
    };

    this.alerts.update((list) => [alert, ...list]);
    this.persistLocalState();

    if (this.isCloudWritable()) {
      void this.createAlertInCloud(alert, this.activeWalletScope());
    }
  }

  deleteAlert(id: string): void {
    this.alerts.update((list) => list.filter((a) => a.id !== id));
    this.persistLocalState();

    if (this.isCloudWritable() && this.cloudAlerts().some((a) => a.id === id)) {
      void this.deleteAlertInCloud(id);
    }
  }

  resetDemoPoliciesAndAlerts(): void {
    const scope = this.activeWalletScope();
    const isWallet = scope.length > 0;

    if (isWallet) {
      const toDeletePolicies = this.cloudPolicies().filter((p) => p.walletAddress === scope);
      const toDeleteAlerts = this.cloudAlerts().filter((a) => a.walletAddress === scope);
      this.policies.set([]);
      this.alerts.set([]);
      this.persistLocalState();

      if (this.isCloudWritable()) {
        for (const p of toDeletePolicies) void this.deletePolicyInCloud(p.id);
        for (const a of toDeleteAlerts) void this.deleteAlertInCloud(a.id);
      }
      return;
    }

    const toDeleteCustomPolicies = this.cloudPolicies().filter(
      (p) => p.walletAddress === '' && !DEFAULT_DEMO_POLICIES.some((d) => d.id === p.id),
    );
    const toDeleteCustomAlerts = this.cloudAlerts().filter(
      (a) => a.walletAddress === '' && !DEFAULT_DEMO_ALERTS.some((d) => d.id === a.id),
    );

    this.policies.set(DEFAULT_DEMO_POLICIES);
    this.alerts.set(DEFAULT_DEMO_ALERTS);
    this.persistLocalState();

    if (this.isCloudWritable()) {
      for (const p of toDeleteCustomPolicies) void this.deletePolicyInCloud(p.id);
      for (const a of toDeleteCustomAlerts) void this.deleteAlertInCloud(a.id);
      for (const p of DEFAULT_DEMO_POLICIES) void this.createPolicyInCloud(p, '');
      for (const a of DEFAULT_DEMO_ALERTS) void this.createAlertInCloud(a, '');
    }
  }

  getWorkspaceAiContext() {
    const w = this.wallet.state();
    const top = this.topAsset();
    const market = this.liveMarket();
    const policyList = this.policies();
    const alertList = this.alerts();

    return {
      mode: this.mode(),
      timeframe: this.timeframe(),
      timeframeDelta: this.timeframeDelta(),
      wallet: {
        status: w.status,
        providerName: w.providerName,
        shortAddress: w.shortAddress,
        isLoadingPortfolio: this.isLoadingWalletPortfolio(),
        portfolioError: this.walletPortfolioError(),
      },
      portfolio: {
        totalValueUsd: this.totalValueUsd(),
        stablecoinReservePct: this.stablecoinReservePct(),
        hasNonZeroAssets: this.hasNonZeroAssets(),
        topAsset: top
          ? {
              symbol: top.symbol,
              allocationPct: top.allocationPct,
              valueUsd: top.valueUsd,
            }
          : null,
        assets: this.activeAssets(),
      },
      policies: {
        compliantCount: this.compliantPolicyCount(),
        attentionCount: this.attentionPolicyCount(),
        totalCount: policyList.length,
        items: policyList,
      },
      alerts: {
        triggeredCount: alertList.filter((a) => a.enabled && a.triggered).length,
        enabledCount: alertList.filter((a) => a.enabled).length,
        totalCount: alertList.length,
        items: alertList,
      },
      market: {
        source: market.source,
        updatedAt: market.updatedAt,
        error: market.error,
      },
      scenarioPresets: SCENARIO_PRESETS,
    };
  }

  generateSimulatedAssistantReply(prompt: string): ChatMessage {
    const normalized = prompt.trim().toLowerCase();
    const isWallet = this.mode() === 'wallet' || this.wallet.isConnected();
    const total = this.totalValueUsd();
    const top = this.topAsset();
    const stablePct = this.stablecoinReservePct();
    const assets = this.activeAssets();
    const policyList = this.policies();
    const alertList = this.alerts();
    const attentionPolicies = policyList.filter((p) => p.enabled && p.status === 'Attention');
    const triggeredAlerts = alertList.filter((a) => a.enabled && a.triggered);
    const fmtTotal = `$${total.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

    if (!isWallet) {
      const exactMatch = SIMULATED_ASSISTANT_PROMPTS.find(
        (item) => item.prompt.toLowerCase() === normalized,
      );
      if (exactMatch) {
        return {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: exactMatch.content,
          timestamp: 'Just now',
          sourceLabel: 'Demo AI Analysis',
          highlights: exactMatch.highlights,
        };
      }
    }

    if (isWallet && assets.length === 0) {
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content:
          'Your connected Solana wallet currently holds $0.00 across 0 active token balances. Once your wallet receives SOL or SPL tokens, VaultMind will analyze allocation weights, stablecoin liquidity, and concentration exposure. You can click "Reload On-Chain" in the sidebar to refresh balances.',
        timestamp: 'Just now',
        sourceLabel: 'Workspace Summary',
        highlights: [
          {label: 'Portfolio Value', value: '$0.00', tone: 'neutral'},
          {label: 'Active Holdings', value: '0 assets', tone: 'neutral'},
          {label: 'Active Policies', value: `${policyList.length} rules`, tone: 'neutral'},
        ],
      };
    }

    if (normalized.includes('policy') || normalized.includes('policies') || normalized.includes('rule') || normalized.includes('compliance')) {
      const ruleNames =
        attentionPolicies.length > 0
          ? attentionPolicies.map((p) => `${p.title} (${p.currentValue}% vs ${p.thresholdValue}% limit)`).join('; ')
          : 'All enabled policies are currently compliant.';
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: `Your workspace tracks ${policyList.length} treasury policies (${this.compliantPolicyCount()} compliant, ${this.attentionPolicyCount()} needing attention). ${ruleNames} You can adjust thresholds or add custom rules in the Policies & Alerts tab.`,
        timestamp: 'Just now',
        sourceLabel: isWallet ? 'Workspace Summary' : 'Demo AI Analysis',
        highlights: [
          {label: 'Compliant Rules', value: `${this.compliantPolicyCount()}`, tone: 'positive'},
          {
            label: 'Attention Flags',
            value: `${this.attentionPolicyCount()}`,
            tone: this.attentionPolicyCount() > 0 ? 'warning' : 'positive',
          },
          {label: 'Active Alerts', value: `${triggeredAlerts.length} triggered`, tone: triggeredAlerts.length > 0 ? 'warning' : 'neutral'},
        ],
      };
    }

    if (normalized.includes('alert') || normalized.includes('monitor') || normalized.includes('trigger')) {
      const triggeredSummary =
        triggeredAlerts.length > 0
          ? `Triggered right now: ${triggeredAlerts.map((a) => `${a.title} (${a.condition})`).join(', ')}.`
          : 'No enabled alerts are currently triggered.';
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: `You have ${alertList.length} Smart Alerts configured (${alertList.filter((a) => a.enabled).length} enabled). ${triggeredSummary} You can create or toggle notifications in Policies & Alerts.`,
        timestamp: 'Just now',
        sourceLabel: isWallet ? 'Workspace Summary' : 'Demo AI Analysis',
        highlights: [
          {label: 'Total Alerts', value: `${alertList.length}`, tone: 'neutral'},
          {label: 'Triggered', value: `${triggeredAlerts.length}`, tone: triggeredAlerts.length > 0 ? 'warning' : 'positive'},
          {label: 'Execution Mode', value: 'Non-Custodial', tone: 'positive'},
        ],
      };
    }

    if (normalized.includes('simulat') || normalized.includes('drop') || normalized.includes('crash') || normalized.includes('drawdown') || normalized.includes('stress')) {
      const shockPct = normalized.includes('30') ? 0.3 : normalized.includes('35') ? 0.35 : 0.2;
      const nonStableUsd = assets
        .filter((a) => a.symbol !== 'USDC' && a.symbol !== 'USDT')
        .reduce((sum, a) => sum + (a.valueUsd ?? 0), 0);
      const lossUsd = nonStableUsd * shockPct;
      const postShock = Math.max(0, total - lossUsd);
      const impactPct = total > 0 ? (lossUsd / total) * 100 : 0;
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: `A -${Math.round(shockPct * 100)}% uniform pullback across non-stablecoin holdings would reduce your ${fmtTotal} treasury by -$${lossUsd.toLocaleString('en-US', {maximumFractionDigits: 0})} (-${impactPct.toFixed(2)}%) to $${postShock.toLocaleString('en-US', {maximumFractionDigits: 0})}, while leaving stablecoins (${stablePct.toFixed(1)}%) intact. Open Scenario Simulator to run multi-asset correlated presets.`,
        timestamp: 'Just now',
        sourceLabel: isWallet ? 'Workspace Summary' : 'Demo AI Analysis',
        highlights: [
          {label: 'Projected Value', value: `$${postShock.toLocaleString('en-US', {maximumFractionDigits: 0})}`, tone: 'neutral'},
          {label: 'Drawdown Impact', value: `-${impactPct.toFixed(2)}%`, tone: 'warning'},
          {label: 'Stablecoin Buffer', value: `${stablePct.toFixed(1)}%`, tone: 'positive'},
        ],
      };
    }

    const assetMatch = assets.find(
      (a) =>
        normalized.includes(a.symbol.toLowerCase()) ||
        normalized.includes(a.name.toLowerCase()),
    );
    if (assetMatch) {
      const valStr =
        assetMatch.valueUsd !== null
          ? `$${assetMatch.valueUsd.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`
          : 'Unpriced';
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: `${assetMatch.name} (${assetMatch.symbol}) on ${assetMatch.chain} currently holds ${assetMatch.balance.toLocaleString('en-US', {maximumFractionDigits: 4})} units valued at ${valStr}, representing ${assetMatch.allocationPct.toFixed(2)}% of your active portfolio (volatility: ${assetMatch.volatility}).`,
        timestamp: 'Just now',
        sourceLabel: isWallet ? 'Workspace Summary' : 'Demo AI Analysis',
        highlights: [
          {label: `${assetMatch.symbol} Value`, value: valStr, tone: 'neutral'},
          {label: 'Portfolio Weight', value: `${assetMatch.allocationPct.toFixed(2)}%`, tone: assetMatch.allocationPct > 50 ? 'warning' : 'neutral'},
          {label: 'Volatility', value: assetMatch.volatility, tone: assetMatch.volatility === 'High' ? 'warning' : 'positive'},
        ],
      };
    }

    return {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      content: `Your ${isWallet ? 'connected Solana wallet' : 'simulated demo'} treasury totals ${fmtTotal} across ${assets.length} assets (${this.timeframe()} window). ${top ? `${top.symbol} is your largest holding at ${top.allocationPct.toFixed(2)}%` : 'Balances are currently zero'}, stablecoin reserves sit at ${stablePct.toFixed(2)}%, and ${this.attentionPolicyCount()} policy item(s) plus ${triggeredAlerts.length} alert(s) require attention.`,
      timestamp: 'Just now',
      sourceLabel: isWallet ? 'Workspace Summary' : 'Demo AI Analysis',
      highlights: [
        {label: 'Portfolio Value', value: fmtTotal, tone: 'neutral'},
        {
          label: 'Stablecoin Share',
          value: `${stablePct.toFixed(1)}%`,
          tone: stablePct >= 20 ? 'positive' : 'warning',
        },
        {
          label: 'Policy Flags',
          value: `${this.attentionPolicyCount()} attention`,
          tone: this.attentionPolicyCount() > 0 ? 'warning' : 'positive',
        },
      ],
    };
  }

  async askLiveGeminiAssistant(
    prompt: string,
    history: ChatMessage[] = [],
  ): Promise<{ok: true; message: ChatMessage} | {ok: false; error: string}> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    try {
      const workspaceContext = this.getWorkspaceAiContext();
      const mappedHistory = history
        .filter(
          (msg) =>
            !msg.id.startsWith('copilot-welcome') &&
            !msg.id.startsWith('welcome-') &&
            msg.content.trim().length > 0,
        )
        .slice(-12)
        .map((msg) => ({
          role: msg.role,
          content: msg.content,
        }));

      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          history: mappedHistory,
          workspaceContext,
          portfolioContext: {
            mode: workspaceContext.mode,
            totalValueUsd: workspaceContext.portfolio.totalValueUsd,
            stablecoinReservePct: workspaceContext.portfolio.stablecoinReservePct,
            assets: workspaceContext.portfolio.assets,
          },
          policies: workspaceContext.policies.items,
        }),
      });

      const rawText = await res.text();
      let data: {
        reply?: string;
        highlights?: ChatMessage['highlights'];
        error?: string;
        message?: string;
      } = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          return {
            ok: false,
            error: 'Live AI returned an unexpected response format. Please retry your question.',
          };
        }
      }

      if (!res.ok || !data.reply) {
        return {
          ok: false,
          error:
            data.error ||
            data.message ||
            'Live AI analysis is currently unavailable right now. Please try again.',
        };
      }

      const validHighlights = Array.isArray(data.highlights)
        ? data.highlights.filter(
            (h): h is NonNullable<ChatMessage['highlights']>[number] =>
              typeof h === 'object' &&
              h !== null &&
              typeof h.label === 'string' &&
              typeof h.value === 'string',
          )
        : undefined;

      return {
        ok: true,
        message: {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: data.reply,
          timestamp: 'Just now',
          sourceLabel: 'Live AI Analysis',
          highlights: validHighlights && validHighlights.length > 0 ? validHighlights : undefined,
        },
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          ok: false,
          error: 'Live AI request timed out. Please try sending your question again.',
        };
      }
      return {
        ok: false,
        error: 'Unable to complete live AI analysis right now. Please try again shortly.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async initAuthFreeWorkspace(): Promise<void> {
    const db = this.firebase.db;
    if (!db) return;

    const workspaceId = this.getOrCreateWorkspaceId();
    const workspacePath = `workspaces/${workspaceId}`;
    const workspaceRef = doc(db, 'workspaces', workspaceId);

    try {
      const snapshot = await getDoc(workspaceRef);
      if (!snapshot.exists()) {
        await setDoc(workspaceRef, {
          workspaceId,
          preferredMode: this.mode(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (
        message.includes('the client is offline') ||
        message.includes('unavailable') ||
        message.includes('network')
      ) {
        console.warn('Firestore unavailable; continuing with local workspace storage.');
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, workspacePath);
    }

    this.attachCloudListeners(workspaceId);
  }

  private getOrCreateWorkspaceId(): string {
    try {
      const existing = localStorage.getItem(WORKSPACE_ID_STORAGE_KEY);
      if (existing && WORKSPACE_ID_REGEX.test(existing)) {
        return existing;
      }
    } catch {
      // Ignore storage read error
    }

    const randomUuid =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`.padEnd(32, '0');
    const generated = `ws-${randomUuid}`;

    try {
      localStorage.setItem(WORKSPACE_ID_STORAGE_KEY, generated);
    } catch {
      // Ignore storage write error
    }
    return generated;
  }

  private isCloudWritable(): boolean {
    return Boolean(
      isPlatformBrowser(this.platformId) && this.firebase.db && this.activeWorkspaceId,
    );
  }

  private activeWalletScope(): string {
    const w = this.wallet.state();
    if ((this.mode() === 'wallet' || w.status === 'connected') && w.publicKey) {
      return w.publicKey.slice(0, 64);
    }
    return '';
  }

  private refreshScopedRules(): void {
    const scope = this.activeWalletScope();
    if (this.activeWorkspaceId) {
      if (this.policiesSnapshotReady) {
        const filteredPolicies = this.cloudPolicies()
          .filter((p) => p.walletAddress === scope)
          .map((p) => {
            const {walletAddress, ...policy} = p;
            void walletAddress;
            return policy;
          });
        this.policies.set(filteredPolicies);
      }
      if (this.alertsSnapshotReady) {
        const filteredAlerts = this.cloudAlerts()
          .filter((a) => a.walletAddress === scope)
          .map((a) => {
            const {walletAddress, ...alert} = a;
            void walletAddress;
            return alert;
          });
        this.alerts.set(filteredAlerts);
      }
      return;
    }

    if (scope) {
      this.hydrateWalletRules(scope);
    } else {
      this.hydrateDemoState();
    }
  }

  private attachCloudListeners(workspaceId: string): void {
    this.detachCloudListeners();
    const db = this.firebase.db;
    if (!db) return;

    this.activeWorkspaceId = workspaceId;
    this.policiesSnapshotReady = false;
    this.alertsSnapshotReady = false;

    const policiesPath = `workspaces/${workspaceId}/policies`;
    const policiesQuery = query(
      collection(db, 'workspaces', workspaceId, 'policies'),
      where('workspaceId', '==', workspaceId),
    );
    this.policiesUnsub = onSnapshot(
      policiesQuery,
      (snapshot) => {
        const records: ScopedPolicy[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data['title'] ?? ''),
            category: (data['category'] as TreasuryPolicy['category']) ?? 'Concentration',
            ruleSummary: String(data['ruleSummary'] ?? ''),
            thresholdValue: Number(data['thresholdValue'] ?? 50),
            unit: '%',
            currentValue: Number(data['currentValue'] ?? 0),
            enabled: Boolean(data['enabled']),
            status: (data['status'] as TreasuryPolicy['status']) ?? 'Compliant',
            walletAddress: String(data['walletAddress'] ?? ''),
          };
        });

        this.cloudPolicies.set(records);
        this.policiesSnapshotReady = true;
        this.maybeSeedInitialDemoRules(workspaceId);
        this.refreshScopedRules();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, policiesPath);
      },
    );

    const alertsPath = `workspaces/${workspaceId}/alerts`;
    const alertsQuery = query(
      collection(db, 'workspaces', workspaceId, 'alerts'),
      where('workspaceId', '==', workspaceId),
    );
    this.alertsUnsub = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const records: ScopedAlert[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data['title'] ?? ''),
            condition: String(data['condition'] ?? ''),
            assetSymbol: String(data['assetSymbol'] ?? 'SOL'),
            severity: (data['severity'] as SmartAlert['severity']) ?? 'info',
            enabled: Boolean(data['enabled']),
            triggered: Boolean(data['triggered']),
            lastChecked: String(data['lastChecked'] ?? 'Active'),
            walletAddress: String(data['walletAddress'] ?? ''),
          };
        });

        this.cloudAlerts.set(records);
        this.alertsSnapshotReady = true;
        this.maybeSeedInitialDemoRules(workspaceId);
        this.refreshScopedRules();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, alertsPath);
      },
    );
  }

  private detachCloudListeners(): void {
    this.policiesUnsub?.();
    this.alertsUnsub?.();
    this.policiesUnsub = null;
    this.alertsUnsub = null;
    this.activeWorkspaceId = null;
    this.policiesSnapshotReady = false;
    this.alertsSnapshotReady = false;
    this.cloudPolicies.set([]);
    this.cloudAlerts.set([]);
  }

  private maybeSeedInitialDemoRules(workspaceId: string): void {
    if (!this.policiesSnapshotReady || !this.alertsSnapshotReady) return;
    if (this.seededThisSessionForWorkspace === workspaceId) return;

    const alreadySeeded = this.hasSeededCloudStorage(workspaceId);
    const hasAnyPolicies = this.cloudPolicies().length > 0;
    const hasAnyAlerts = this.cloudAlerts().length > 0;

    if (!alreadySeeded && !hasAnyPolicies && !hasAnyAlerts) {
      this.seededThisSessionForWorkspace = workspaceId;
      this.markSeededCloudStorage(workspaceId);
      for (const p of DEFAULT_DEMO_POLICIES) void this.createPolicyInCloud(p, '');
      for (const a of DEFAULT_DEMO_ALERTS) void this.createAlertInCloud(a, '');
    } else {
      this.seededThisSessionForWorkspace = workspaceId;
      this.markSeededCloudStorage(workspaceId);
    }
  }

  private async updateWorkspaceModeInCloud(preferredMode: PortfolioMode): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}`;
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId), {
        preferredMode,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }

  private async createPolicyInCloud(policy: TreasuryPolicy, walletAddress: string): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/policies/${policy.id}`;
    try {
      await setDoc(doc(db, 'workspaces', workspaceId, 'policies', policy.id), {
        workspaceId,
        title: this.clampString(policy.title, 2, 120, 'Treasury Policy'),
        category: policy.category,
        ruleSummary: this.clampString(policy.ruleSummary, 3, 300, 'Portfolio guardrail rule'),
        thresholdValue: this.clampNumber(policy.thresholdValue, 1, 100),
        unit: '%',
        currentValue: this.clampNumber(policy.currentValue, 0, 100),
        enabled: Boolean(policy.enabled),
        status: policy.status === 'Attention' ? 'Attention' : 'Compliant',
        walletAddress: walletAddress.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  private async updatePolicyEnabledInCloud(policyId: string, enabled: boolean): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/policies/${policyId}`;
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'policies', policyId), {
        enabled,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }

  private async deletePolicyInCloud(policyId: string): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/policies/${policyId}`;
    try {
      await deleteDoc(doc(db, 'workspaces', workspaceId, 'policies', policyId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }

  private async createAlertInCloud(alert: SmartAlert, walletAddress: string): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/alerts/${alert.id}`;
    try {
      await setDoc(doc(db, 'workspaces', workspaceId, 'alerts', alert.id), {
        workspaceId,
        title: this.clampString(alert.title, 2, 120, 'Smart Alert'),
        condition: this.clampString(alert.condition, 2, 200, 'Threshold alert'),
        assetSymbol: this.clampString(alert.assetSymbol, 1, 24, 'SOL'),
        severity: alert.severity,
        enabled: Boolean(alert.enabled),
        triggered: Boolean(alert.triggered),
        lastChecked: this.clampString(alert.lastChecked, 1, 60, 'Active'),
        walletAddress: walletAddress.slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }

  private async updateAlertEnabledInCloud(alertId: string, enabled: boolean): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/alerts/${alertId}`;
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId, 'alerts', alertId), {
        enabled,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }

  private async deleteAlertInCloud(alertId: string): Promise<void> {
    const db = this.firebase.db;
    const workspaceId = this.activeWorkspaceId;
    if (!db || !workspaceId) return;

    const docPath = `workspaces/${workspaceId}/alerts/${alertId}`;
    try {
      await deleteDoc(doc(db, 'workspaces', workspaceId, 'alerts', alertId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }
  }

  private hydrateDemoState(): void {
    this.policies.set(DEFAULT_DEMO_POLICIES);
    this.alerts.set(DEFAULT_DEMO_ALERTS);
    try {
      const savedPolicies = localStorage.getItem(DEMO_POLICIES_STORAGE_KEY);
      if (savedPolicies) {
        const parsed = JSON.parse(savedPolicies) as TreasuryPolicy[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.policies.set(parsed);
        }
      }
      const savedAlerts = localStorage.getItem(DEMO_ALERTS_STORAGE_KEY);
      if (savedAlerts) {
        const parsed = JSON.parse(savedAlerts) as SmartAlert[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.alerts.set(parsed);
        }
      }
    } catch {
      // Ignore storage parsing errors and keep defaults
    }
  }

  private hydrateWalletRules(address: string): void {
    this.policies.set([]);
    this.alerts.set([]);
    try {
      const savedPolicies = localStorage.getItem(`${WALLET_POLICIES_PREFIX}${address}`);
      if (savedPolicies) {
        const parsed = JSON.parse(savedPolicies) as TreasuryPolicy[];
        if (Array.isArray(parsed)) {
          this.policies.set(parsed);
        }
      }
      const savedAlerts = localStorage.getItem(`${WALLET_ALERTS_PREFIX}${address}`);
      if (savedAlerts) {
        const parsed = JSON.parse(savedAlerts) as SmartAlert[];
        if (Array.isArray(parsed)) {
          this.alerts.set(parsed);
        }
      }
    } catch {
      // Keep clean empty arrays for connected wallet
    }
  }

  private persistLocalState(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const pubKey = this.wallet.state().publicKey;
      if ((this.mode() === 'wallet' || this.wallet.isConnected()) && pubKey) {
        localStorage.setItem(`${WALLET_POLICIES_PREFIX}${pubKey}`, JSON.stringify(this.policies()));
        localStorage.setItem(`${WALLET_ALERTS_PREFIX}${pubKey}`, JSON.stringify(this.alerts()));
      } else {
        localStorage.setItem(DEMO_POLICIES_STORAGE_KEY, JSON.stringify(this.policies()));
        localStorage.setItem(DEMO_ALERTS_STORAGE_KEY, JSON.stringify(this.alerts()));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  private hasSeededCloudStorage(workspaceId: string): boolean {
    try {
      return localStorage.getItem(`${CLOUD_SEEDED_PREFIX}${workspaceId}`) === '1';
    } catch {
      return false;
    }
  }

  private markSeededCloudStorage(workspaceId: string): void {
    try {
      localStorage.setItem(`${CLOUD_SEEDED_PREFIX}${workspaceId}`, '1');
    } catch {
      // Ignore storage quota errors
    }
  }

  private clampString(value: string, min: number, max: number, fallback: string): string {
    const trimmed = value.trim();
    if (trimmed.length < min) {
      return fallback.slice(0, max);
    }
    return trimmed.slice(0, max);
  }

  private clampNumber(value: number, min: number, max: number): number {
    const num = Number(value);
    if (!Number.isFinite(num)) return min;
    return Math.min(max, Math.max(min, Number(num.toFixed(2))));
  }
}
