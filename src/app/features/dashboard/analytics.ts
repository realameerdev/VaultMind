import {ChangeDetectionStrategy, Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {TreasuryService} from '../../core/services/treasury';
import {AllocationDonutChart} from '../../shared/components/allocation-donut-chart';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-analytics',
  imports: [MatIconModule, ReactiveFormsModule, AllocationDonutChart],
  template: `
    <div class="space-y-6 max-w-7xl mx-auto">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-[#F8FAFC]">Portfolio Analytics</h1>
          <p class="text-sm text-[#94A3B8] mt-0.5">
            Asset-level exposure, volatility breakdown, and CoinGecko market reference prices.
          </p>
        </div>

        <button
          type="button"
          [disabled]="treasury.isLoadingMarket()"
          (click)="treasury.refreshMarketPrices()"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors disabled:opacity-50"
        >
          <mat-icon
            class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981]"
            [class.animate-spin]="treasury.isLoadingMarket()"
          >
            sync
          </mat-icon>
          <span>{{ treasury.isLoadingMarket() ? 'Refreshing...' : 'Refresh CoinGecko Prices' }}</span>
        </button>
      </div>

      <!-- CoinGecko Market Reference Strip -->
      <div class="p-5 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981]">show_chart</mat-icon>
            <h2 class="text-sm font-semibold text-[#F8FAFC]">CoinGecko Market Reference</h2>
          </div>
          <span class="text-xs text-[#94A3B8]">
            @if (treasury.liveMarket().source === 'coingecko-live') {
              Live CoinGecko Feed · Updated just now
            } @else {
              Demo Reference Prices (Live feed unavailable or offline)
            }
          </span>
        </div>

        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          @for (item of marketCards(); track item.id) {
            <div class="p-3.5 rounded-xl bg-[#0B1728] border border-slate-400/10">
              <div class="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>{{ item.symbol }} / USD</span>
                <span
                  class="font-mono-tabular font-semibold"
                  [class]="item.change >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'"
                >
                  {{ item.change >= 0 ? '+' : '' }}{{ item.change.toFixed(2) }}%
                </span>
              </div>
              <div class="text-lg font-bold text-[#F8FAFC] font-mono-tabular mt-1">
                &#36;{{ item.price.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Risk Concentration Metrics + Distribution -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-5 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4">
          <h2 class="text-base font-semibold text-[#F8FAFC]">Concentration &amp; Liquidity Profile</h2>
          <div class="space-y-3">
            <div class="p-4 rounded-xl bg-[#0B1728] border border-slate-400/10 flex items-center justify-between">
              <div>
                <div class="text-xs text-[#94A3B8]">Non-Stablecoin Volatile Share</div>
                <div class="text-xs text-[#64748B] mt-0.5">SOL + BTC + ETH combined weight</div>
              </div>
              <div class="text-lg font-bold text-[#F8FAFC] font-mono-tabular">
                {{ (100 - treasury.stablecoinReservePct()).toFixed(2) }}%
              </div>
            </div>

            <div class="p-4 rounded-xl bg-[#0B1728] border border-slate-400/10 flex items-center justify-between">
              <div>
                <div class="text-xs text-[#94A3B8]">Herfindahl Concentration Index</div>
                <div class="text-xs text-[#64748B] mt-0.5">Lower indicates broader diversification</div>
              </div>
              <div class="text-lg font-bold text-[#F59E0B] font-mono-tabular">
                {{ hhiScore().toFixed(0) }} / 10,000
              </div>
            </div>

            <div class="p-4 rounded-xl bg-[#0B1728] border border-slate-400/10 flex items-center justify-between">
              <div>
                <div class="text-xs text-[#94A3B8]">Estimated Runway @ $25k/mo</div>
                <div class="text-xs text-[#64748B] mt-0.5">Based strictly on USDC liquid reserve</div>
              </div>
              <div class="text-lg font-bold text-[#10B981] font-mono-tabular">
                {{ runwayMonths().toFixed(1) }} mos
              </div>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4">
          <h2 class="text-base font-semibold text-[#F8FAFC]">Portfolio Weighting</h2>
          <app-allocation-donut-chart [assets]="treasury.activeAssets()" />
        </div>
      </div>

      <!-- Filterable Holdings Table -->
      <div class="rounded-[20px] bg-[#101D30] border border-slate-400/15 overflow-hidden">
        <div class="p-5 border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-4">
          <h2 class="text-base font-semibold text-[#F8FAFC]">Holdings Breakdown</h2>
          <div class="flex flex-wrap items-center gap-3">
            <div class="relative">
              <mat-icon
                class="!text-[17px] !w-[17px] !h-[17px] text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              >
                search
              </mat-icon>
              <input
                type="text"
                [formControl]="searchControl"
                placeholder="Filter by symbol or name..."
                aria-label="Filter holdings"
                class="pl-9 pr-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-xs text-[#F8FAFC] placeholder-[#64748B]"
              />
            </div>

            <div class="inline-flex p-1 rounded-xl bg-[#0B1728] border border-slate-400/15">
              <button
                type="button"
                (click)="sortBy.set('value')"
                class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                [class]="sortBy() === 'value' ? 'bg-[#142238] text-[#10B981]' : 'text-[#94A3B8]'"
              >
                Sort: Value
              </button>
              <button
                type="button"
                (click)="sortBy.set('change')"
                class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                [class]="sortBy() === 'change' ? 'bg-[#142238] text-[#10B981]' : 'text-[#94A3B8]'"
              >
                Sort: 24h %
              </button>
            </div>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-400/10 text-xs text-[#64748B]">
                <th class="py-3 px-6 font-medium">Asset</th>
                <th class="py-3 px-6 font-medium">Network</th>
                <th class="py-3 px-6 font-medium text-right">Balance</th>
                <th class="py-3 px-6 font-medium text-right">Price (USD)</th>
                <th class="py-3 px-6 font-medium text-right">24h Change</th>
                <th class="py-3 px-6 font-medium text-right">Volatility</th>
                <th class="py-3 px-6 font-medium text-right">Allocation</th>
                <th class="py-3 px-6 font-medium text-right">Total Value</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-400/10 text-sm">
              @if (filteredAssets().length === 0) {
                <tr>
                  <td colspan="8" class="py-10 px-6 text-center text-sm text-[#64748B]">
                    No matching assets found for "{{ searchQuery() }}".
                  </td>
                </tr>
              } @else {
                @for (asset of filteredAssets(); track asset.id) {
                  <tr class="hover:bg-[#142238]/60 transition-colors">
                    <td class="py-3.5 px-6">
                      <div class="flex items-center gap-3">
                        <span
                          class="w-2.5 h-2.5 rounded-sm shrink-0"
                          [style.background-color]="asset.color"
                        ></span>
                        <div>
                          <div class="font-semibold text-[#F8FAFC]">{{ asset.symbol }}</div>
                          <div class="text-xs text-[#64748B]">{{ asset.name }}</div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3.5 px-6 text-xs text-[#94A3B8]">{{ asset.chain }}</td>
                    <td class="py-3.5 px-6 text-right font-mono-tabular text-[#F8FAFC]">
                      {{ asset.balance.toLocaleString('en-US') }}
                    </td>
                    <td class="py-3.5 px-6 text-right font-mono-tabular text-[#94A3B8]">
                      @if (asset.priceUsd !== null) {
                        &#36;{{ asset.priceUsd.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                      } @else {
                        <span class="text-[#64748B]">Unavailable</span>
                      }
                    </td>
                    <td
                      class="py-3.5 px-6 text-right font-mono-tabular font-medium"
                      [class]="
                        asset.change24hPct === null
                          ? 'text-[#64748B]'
                          : asset.change24hPct >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F87171]'
                      "
                    >
                      @if (asset.change24hPct !== null) {
                        {{ asset.change24hPct >= 0 ? '+' : '' }}{{ asset.change24hPct.toFixed(2) }}%
                      } @else {
                        —
                      }
                    </td>
                    <td class="py-3.5 px-6 text-right text-xs text-[#94A3B8]">
                      {{ asset.volatility }}
                    </td>
                    <td class="py-3.5 px-6 text-right font-mono-tabular text-[#94A3B8]">
                      {{ asset.allocationPct.toFixed(2) }}%
                    </td>
                    <td class="py-3.5 px-6 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                      @if (asset.valueUsd !== null) {
                        &#36;{{ asset.valueUsd.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                      } @else {
                        <span class="text-xs font-normal text-[#64748B]">Unpriced</span>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class DashboardAnalytics implements OnInit {
  readonly treasury = inject(TreasuryService);

  readonly searchControl = new FormControl('', {nonNullable: true});
  readonly searchQuery = signal('');
  readonly sortBy = signal<'value' | 'change'>('value');

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => {
      this.searchQuery.set(val.trim().toLowerCase());
    });
  }

  ngOnInit(): void {
    void this.treasury.refreshMarketPrices();
  }

  readonly marketCards = computed(() => {
    const live = this.treasury.liveMarket().prices;
    const defaults = [
      {id: 'solana', symbol: 'SOL', price: 174.5, change: 4.12},
      {id: 'usd-coin', symbol: 'USDC', price: 1.0, change: 0.01},
      {id: 'bitcoin', symbol: 'BTC', price: 96400.0, change: 1.85},
      {id: 'ethereum', symbol: 'ETH', price: 3450.94, change: -0.74},
    ];
    return defaults.map((d) => ({
      ...d,
      price: live?.[d.id]?.usd ?? d.price,
      change: live?.[d.id]?.usd_24h_change ?? d.change,
    }));
  });

  readonly filteredAssets = computed(() => {
    const q = this.searchQuery();
    const list = this.treasury
      .activeAssets()
      .filter(
        (a) =>
          !q ||
          a.symbol.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q),
      );
    return [...list].sort((a, b) =>
      this.sortBy() === 'value'
        ? (b.valueUsd ?? -1) - (a.valueUsd ?? -1)
        : (b.change24hPct ?? -999) - (a.change24hPct ?? -999),
    );
  });

  readonly hhiScore = computed(() =>
    this.treasury
      .activeAssets()
      .reduce((sum, a) => sum + a.allocationPct * a.allocationPct, 0),
  );

  readonly runwayMonths = computed(() => {
    const usdc = this.treasury
      .activeAssets()
      .filter((a) => a.symbol === 'USDC' || a.symbol === 'USDT')
      .reduce((sum, a) => sum + (a.valueUsd ?? 0), 0);
    return usdc / 25000;
  });
}
