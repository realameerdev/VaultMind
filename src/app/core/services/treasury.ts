import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, effect, inject, signal} from '@angular/core';
import {
  DEFAULT_DEMO_ALERTS,
  DEFAULT_DEMO_POLICIES,
  DEMO_HISTORY_SERIES,
  DEMO_TIMEFRAME_DELTAS,
  DEMO_TREASURY_ASSETS,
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
import {WalletService} from './wallet';

const DEMO_POLICIES_STORAGE_KEY = 'vaultmind_demo_policies_v1';
const DEMO_ALERTS_STORAGE_KEY = 'vaultmind_demo_alerts_v1';
const WALLET_POLICIES_PREFIX = 'vaultmind_wallet_policies_v1_';
const WALLET_ALERTS_PREFIX = 'vaultmind_wallet_alerts_v1_';

@Injectable({providedIn: 'root'})
export class TreasuryService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly wallet = inject(WalletService);
  private lastSyncedWalletAddress: string | null = null;
  private inflightPortfolioAddress: string | null = null;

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
            // Immediately wipe out all demo balances, portfolio cache, policies, and alerts
            this.walletPortfolio.set(null);
            this.walletPortfolioError.set(null);
            this.hydrateWalletRules(w.publicKey);
            void this.loadWalletPortfolio(w.publicKey);
          } else if (this.mode() !== 'wallet') {
            this.mode.set('wallet');
          }
        } else if (w.status === 'disconnected') {
          if (this.lastSyncedWalletAddress !== null) {
            this.lastSyncedWalletAddress = null;
            this.clearWalletPortfolio();
            this.mode.set('demo');
            this.hydrateDemoState();
          }
        }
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
    // Never show demo data while a real wallet is connected
    if (this.wallet.isConnected() && mode === 'demo') {
      this.mode.set('wallet');
      return;
    }
    this.mode.set(mode);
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
          body.error || `Unable to retrieve on-chain portfolio (HTTP ${res.status}).`,
        );
        return;
      }

      this.walletPortfolio.set(body as WalletPortfolioResponse);
      if (body.marketDataSource === 'coingecko-live') {
        await this.refreshMarketPrices();
      }
    } catch (err) {
      this.walletPortfolioError.set(
        err instanceof Error ? err.message : 'Network error loading Solana portfolio.',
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
          error: body.error || body.message || `Market feed unavailable (HTTP ${res.status})`,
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
          error: data.error ?? data.message ?? 'CoinGecko market feed unavailable.',
        });
      }
    } catch (err) {
      this.liveMarket.set({
        source: 'demo-reference',
        updatedAt: null,
        prices: null,
        error: err instanceof Error ? err.message : 'Unable to fetch market prices',
      });
    } finally {
      this.isLoadingMarket.set(false);
    }
  }

  togglePolicy(id: string): void {
    this.policies.update((list) =>
      list.map((p) => (p.id === id ? {...p, enabled: !p.enabled} : p)),
    );
    this.persistState();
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

    if (input.category === 'Concentration') {
      currentValue = topPct;
      status = topPct > input.thresholdValue ? 'Attention' : 'Compliant';
    } else if (input.category === 'Liquidity') {
      currentValue = stablePct;
      status = stablePct < input.thresholdValue ? 'Attention' : 'Compliant';
    }

    const newPolicy: TreasuryPolicy = {
      id: `pol-${Date.now()}`,
      title: input.title,
      category: input.category,
      ruleSummary: input.ruleSummary,
      thresholdValue: input.thresholdValue,
      unit: '%',
      currentValue,
      enabled: true,
      status,
    };

    this.policies.update((list) => [newPolicy, ...list]);
    this.persistState();
  }

  deletePolicy(id: string): void {
    this.policies.update((list) => list.filter((p) => p.id !== id));
    this.persistState();
  }

  toggleAlert(id: string): void {
    this.alerts.update((list) =>
      list.map((a) => (a.id === id ? {...a, enabled: !a.enabled} : a)),
    );
    this.persistState();
  }

  addAlert(input: {
    title: string;
    condition: string;
    assetSymbol: string;
    severity: SmartAlert['severity'];
  }): void {
    const alert: SmartAlert = {
      id: `alt-${Date.now()}`,
      title: input.title,
      condition: input.condition,
      assetSymbol: input.assetSymbol,
      severity: input.severity,
      enabled: true,
      triggered: false,
      lastChecked: this.mode() === 'demo' ? 'Simulated · Just now' : 'Configured · Ready',
    };
    this.alerts.update((list) => [alert, ...list]);
    this.persistState();
  }

  deleteAlert(id: string): void {
    this.alerts.update((list) => list.filter((a) => a.id !== id));
    this.persistState();
  }

  resetDemoPoliciesAndAlerts(): void {
    if (this.mode() === 'wallet' || this.wallet.isConnected()) {
      this.policies.set([]);
      this.alerts.set([]);
      this.persistState();
      return;
    }
    this.policies.set(DEFAULT_DEMO_POLICIES);
    this.alerts.set(DEFAULT_DEMO_ALERTS);
    this.persistState();
  }

  generateSimulatedAssistantReply(prompt: string): ChatMessage {
    const normalized = prompt.trim().toLowerCase();
    const isWallet = this.mode() === 'wallet' || this.wallet.isConnected();

    if (!isWallet) {
      const match = SIMULATED_ASSISTANT_PROMPTS.find(
        (item) =>
          item.prompt.toLowerCase() === normalized ||
          (normalized.includes('sol') && item.prompt.toLowerCase().includes('sol')) ||
          (normalized.includes('bitcoin') && item.prompt.toLowerCase().includes('bitcoin')) ||
          (normalized.includes('20%') && item.prompt.toLowerCase().includes('bitcoin')) ||
          (normalized.includes('allocation') && item.prompt.toLowerCase().includes('allocation')) ||
          (normalized.includes('alert') && item.prompt.toLowerCase().includes('alert')) ||
          (normalized.includes('analyze') && item.prompt.toLowerCase().includes('analyze')),
      );

      if (match) {
        return {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: match.content,
          timestamp: 'Just now',
          sourceLabel: 'Simulated Demo Intelligence',
          highlights: match.highlights,
        };
      }
    }

    const total = this.totalValueUsd();
    const top = this.topAsset();
    const stablePct = this.stablecoinReservePct();
    const assetsCount = this.activeAssets().length;

    if (isWallet && assetsCount === 0) {
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content:
          'Your connected Solana wallet currently holds $0.00 across 0 active token balances. Once your wallet receives SOL or SPL tokens, VaultMind will analyze allocation weights, stablecoin liquidity, and concentration exposure.',
        timestamp: 'Just now',
        sourceLabel: 'Connected Wallet Summary',
        highlights: [
          {label: 'Portfolio Value', value: '$0.00', tone: 'neutral'},
          {label: 'Active Holdings', value: '0 assets', tone: 'neutral'},
        ],
      };
    }

    return {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      content: `Based on your ${isWallet ? 'connected Solana wallet' : 'simulated demo'} portfolio ($${total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}), ${top ? `${top.symbol} is your largest holding at ${top.allocationPct.toFixed(2)}%` : 'your balance is currently zero'}, and stablecoin reserves stand at ${stablePct.toFixed(2)}%. You have ${this.attentionPolicyCount()} policy item(s) flagged for review.`,
      timestamp: 'Just now',
      sourceLabel: isWallet ? 'Connected Wallet Summary' : 'Simulated Demo Intelligence',
      highlights: [
        {label: 'Portfolio Value', value: `$${total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`, tone: 'neutral'},
        {label: 'Stablecoin Share', value: `${stablePct.toFixed(1)}%`, tone: stablePct >= 20 ? 'positive' : 'warning'},
      ],
    };
  }

  async askLiveGeminiAssistant(prompt: string): Promise<{ok: true; message: ChatMessage} | {ok: false; error: string}> {
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          prompt,
          portfolioContext: {
            mode: this.mode(),
            totalValueUsd: this.totalValueUsd(),
            stablecoinReservePct: this.stablecoinReservePct(),
            assets: this.activeAssets(),
          },
          policies: this.policies(),
        }),
      });
      const data = (await res.json()) as {reply?: string; error?: string};
      if (!res.ok || !data.reply) {
        return {
          ok: false,
          error: data.error || 'Live AI analysis is currently unavailable right now.',
        };
      }
      return {
        ok: true,
        message: {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: 'Just now',
          sourceLabel: 'Live AI Analysis',
        },
      };
    } catch {
      return {
        ok: false,
        error: 'Unable to complete live AI analysis right now. Please try again shortly.',
      };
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

  private persistState(): void {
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
}
