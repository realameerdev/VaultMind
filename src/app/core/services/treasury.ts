import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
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

const POLICIES_STORAGE_KEY = 'vaultmind_demo_policies_v1';
const ALERTS_STORAGE_KEY = 'vaultmind_demo_alerts_v1';

@Injectable({providedIn: 'root'})
export class TreasuryService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly wallet = inject(WalletService);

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
      this.hydratePersistedState();
    }
  }

  readonly activeAssets = computed<TreasuryAsset[]>(() => {
    if (this.mode() === 'wallet' && this.wallet.state().status === 'connected') {
      const portfolio = this.walletPortfolio();
      if (portfolio) {
        return portfolio.assets.map((a) => ({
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

      const solBal = this.wallet.state().solBalance ?? 0;
      const liveSolPrice = this.liveMarket().prices?.['solana']?.usd ?? null;
      const solChange = this.liveMarket().prices?.['solana']?.usd_24h_change ?? null;
      return [
        {
          id: 'solana-native',
          symbol: 'SOL',
          name: 'Solana',
          chain: 'Solana Native',
          balance: solBal,
          priceUsd: liveSolPrice,
          valueUsd: liveSolPrice !== null ? Number((solBal * liveSolPrice).toFixed(2)) : null,
          allocationPct: liveSolPrice !== null && solBal > 0 ? 100 : 0,
          change24hPct: solChange,
          volatility: 'High',
          color: '#10B981',
          coingeckoId: 'solana',
          pricingAvailable: liveSolPrice !== null,
          verifiedToken: true,
        },
      ];
    }

    return DEMO_TREASURY_ASSETS;
  });

  readonly totalValueUsd = computed(() => {
    if (this.mode() === 'wallet') {
      const portfolio = this.walletPortfolio();
      if (portfolio) return portfolio.totalValueUsd ?? 0;
    }
    return this.activeAssets().reduce((sum, asset) => sum + (asset.valueUsd ?? 0), 0);
  });

  readonly stablecoinReservePct = computed(() => {
    if (this.mode() === 'wallet' && this.walletPortfolio()) {
      return this.walletPortfolio()!.stablecoinReservePct;
    }
    const total = this.totalValueUsd();
    if (total <= 0) return 0;
    const stable = this.activeAssets()
      .filter((a) => (a.symbol === 'USDC' || a.symbol === 'USDT') && a.valueUsd !== null)
      .reduce((sum, a) => sum + (a.valueUsd ?? 0), 0);
    return Number(((stable / total) * 100).toFixed(2));
  });

  readonly topAsset = computed<TreasuryAsset | null>(() => {
    const sorted = [...this.activeAssets()].sort(
      (a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1),
    );
    return sorted[0] ?? null;
  });

  readonly historySeries = computed<HistoryPoint[]>(() => {
    if (this.mode() === 'wallet') {
      const current = this.totalValueUsd();
      return [
        {label: 'Start', value: current},
        {label: 'Now', value: current},
      ];
    }
    return DEMO_HISTORY_SERIES[this.timeframe()];
  });

  readonly timeframeDelta = computed(() => {
    if (this.mode() === 'wallet') {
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
    this.mode.set(mode);
  }

  setTimeframe(tf: TimeframeKey): void {
    this.timeframe.set(tf);
  }

  async loadWalletPortfolio(address: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId) || !address) return;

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
    this.policies.set(DEFAULT_DEMO_POLICIES);
    this.alerts.set(DEFAULT_DEMO_ALERTS);
    this.persistState();
  }

  generateSimulatedAssistantReply(prompt: string): ChatMessage {
    const normalized = prompt.trim().toLowerCase();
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

    if (match && this.mode() === 'demo') {
      return {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: match.content,
        timestamp: 'Just now',
        sourceLabel: 'Simulated Demo Intelligence',
        highlights: match.highlights,
      };
    }

    const total = this.totalValueUsd();
    const top = this.topAsset();
    const stablePct = this.stablecoinReservePct();

    return {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      content: `Based on your ${this.mode() === 'demo' ? 'simulated demo' : 'connected Solana'} portfolio ($${total.toLocaleString('en-US', {maximumFractionDigits: 2})}), ${top ? `${top.symbol} is your largest holding at ${top.allocationPct.toFixed(2)}%` : 'your balance is currently zero'}, and stablecoin reserves stand at ${stablePct.toFixed(2)}%. You have ${this.attentionPolicyCount()} policy item(s) flagged for review.`,
      timestamp: 'Just now',
      sourceLabel: this.mode() === 'demo' ? 'Simulated Demo Intelligence' : 'Wallet Context Summary',
      highlights: [
        {label: 'Portfolio Value', value: `$${total.toLocaleString('en-US', {maximumFractionDigits: 0})}`, tone: 'neutral'},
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
          error: data.error || `Live AI returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        message: {
          id: `msg-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestamp: 'Just now',
          sourceLabel: 'Gemini Live Analysis',
        },
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach AI endpoint',
      };
    }
  }

  private hydratePersistedState(): void {
    try {
      const savedPolicies = localStorage.getItem(POLICIES_STORAGE_KEY);
      if (savedPolicies) {
        const parsed = JSON.parse(savedPolicies) as TreasuryPolicy[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.policies.set(parsed);
        }
      }
      const savedAlerts = localStorage.getItem(ALERTS_STORAGE_KEY);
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

  private persistState(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(POLICIES_STORAGE_KEY, JSON.stringify(this.policies()));
      localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(this.alerts()));
    } catch {
      // Ignore storage quota errors
    }
  }
}
