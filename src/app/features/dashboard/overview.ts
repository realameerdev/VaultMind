import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {TimeframeKey} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';
import {AllocationDonutChart} from '../../shared/components/allocation-donut-chart';
import {PortfolioAreaChart} from '../../shared/components/portfolio-area-chart';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-overview',
  imports: [MatIconModule, RouterLink, PortfolioAreaChart, AllocationDonutChart],
  template: `
    <div class="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      <!-- Workspace Header + Balanced Action Bar -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div class="min-w-0">
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Treasury Overview
          </h1>
          <p class="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Consolidated portfolio valuation, liquidity reserves, and policy health.
          </p>
        </div>

        <div class="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-2.5 shrink-0">
          <a
            routerLink="/dashboard/market"
            class="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-xl bg-[#0F1C2E] hover:bg-[#142338] border border-slate-400/18 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981] shrink-0">candlestick_chart</mat-icon>
            <span class="sm:hidden">Market</span>
            <span class="hidden sm:inline">Market (500+)</span>
          </a>
          <a
            routerLink="/dashboard/simulator"
            class="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-xl bg-[#0F1C2E] hover:bg-[#142338] border border-slate-400/18 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981] shrink-0">tune</mat-icon>
            <span>Simulate</span>
          </a>
          <a
            routerLink="/dashboard/assistant"
            class="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 min-h-[40px] rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-xs font-bold transition-colors whitespace-nowrap"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] shrink-0">smart_toy</mat-icon>
            <span class="sm:hidden">Copilot</span>
            <span class="hidden sm:inline">Ask AI Copilot</span>
          </a>
        </div>
      </div>

      <!-- KPI Strip (2x2 compact grid on mobile & tablet, 4-across on xl desktop) -->
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-1 min-w-0">
          <div class="text-[11px] sm:text-xs font-medium text-[#94A3B8] truncate">
            Total Treasury Value
          </div>
          @if (treasury.mode() === 'wallet' && treasury.isLoadingWalletPortfolio()) {
            <div class="h-6 sm:h-8 w-28 sm:w-36 rounded-lg bg-[#142338] animate-pulse mt-1"></div>
            <div class="text-[11px] sm:text-xs text-[#8FA3BC]">Syncing portfolio...</div>
          } @else {
            <div class="text-[15px] min-[400px]:text-lg sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular tracking-tight truncate">
              &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
            </div>
            <div class="text-[11px] sm:text-xs font-medium text-[#10B981] font-mono-tabular truncate">
              @if (treasury.mode() === 'demo') {
                +{{ treasury.timeframeDelta().pct.toFixed(2) }}% ({{ treasury.timeframe() }} Demo)
              } @else if (treasury.walletPortfolio(); as wp) {
                {{ wp.pricedAssetCount }} priced · {{ wp.unpricedAssetCount }} unpriced
              } @else {
                Solana Mainnet
              }
            </div>
          }
        </div>

        <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-1 min-w-0">
          <div class="text-[11px] sm:text-xs font-medium text-[#94A3B8] truncate">
            Stablecoin Reserve
          </div>
          <div class="text-[15px] min-[400px]:text-lg sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular tracking-tight truncate">
            {{ treasury.stablecoinReservePct().toFixed(2) }}%
          </div>
          <div
            class="text-[11px] sm:text-xs font-medium truncate"
            [class]="treasury.stablecoinReservePct() >= 20 ? 'text-[#10B981]' : 'text-[#F59E0B]'"
          >
            {{ treasury.stablecoinReservePct() >= 20 ? 'Above 20% target' : 'Below 20% target' }}
          </div>
        </div>

        <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-1 min-w-0">
          <div class="text-[11px] sm:text-xs font-medium text-[#94A3B8] truncate">
            Top Asset Exposure
          </div>
          <div class="text-[15px] min-[400px]:text-lg sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular tracking-tight truncate">
            @if (treasury.topAsset(); as top) {
              {{ top.symbol }} · {{ top.allocationPct.toFixed(1) }}%
            } @else {
              —
            }
          </div>
          <div
            class="text-[11px] sm:text-xs font-medium truncate"
            [class]="(treasury.topAsset()?.allocationPct ?? 0) > 50 ? 'text-[#F59E0B]' : 'text-[#10B981]'"
          >
            {{
              (treasury.topAsset()?.allocationPct ?? 0) > 50
                ? 'Above 50% cap'
                : 'Within 50% cap'
            }}
          </div>
        </div>

        <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-1 min-w-0">
          <div class="text-[11px] sm:text-xs font-medium text-[#94A3B8] truncate">
            Policy Health
          </div>
          @if (treasury.policies().length === 0) {
            <div class="text-[15px] min-[400px]:text-lg sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
              0
            </div>
            <div class="text-[11px] sm:text-xs font-medium text-[#8FA3BC] truncate">
              No rules active
            </div>
          } @else {
            <div class="text-[15px] min-[400px]:text-lg sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
              {{ treasury.compliantPolicyCount() }}/{{ treasury.policies().length }}
            </div>
            <div
              class="text-[11px] sm:text-xs font-medium truncate"
              [class]="treasury.attentionPolicyCount() > 0 ? 'text-[#F59E0B]' : 'text-[#10B981]'"
            >
              {{
                treasury.attentionPolicyCount() > 0
                  ? treasury.attentionPolicyCount() + ' need attention'
                  : 'All rules compliant'
              }}
            </div>
          }
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div class="lg:col-span-7 p-4 sm:p-6 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="text-sm sm:text-base font-semibold text-[#F8FAFC]">Portfolio Trajectory</h2>
              <p class="text-xs text-[#94A3B8] mt-0.5">
                {{ treasury.mode() === 'demo' ? 'Simulated historical performance' : 'Real-time connected wallet valuation' }}
              </p>
            </div>

            @if (treasury.mode() === 'demo') {
              <div class="inline-flex items-center p-1 rounded-xl bg-[#081220] border border-slate-400/14">
                @for (tf of timeframes; track tf) {
                  <button
                    type="button"
                    (click)="treasury.setTimeframe(tf)"
                    class="px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
                    [class]="
                      treasury.timeframe() === tf
                        ? 'bg-[#142338] text-[#10B981]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    "
                  >
                    {{ tf }}
                  </button>
                }
              </div>
            }
          </div>

          <app-portfolio-area-chart [data]="treasury.historySeries()" />
        </div>

        <div class="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-sm sm:text-base font-semibold text-[#F8FAFC]">Asset Allocation</h2>
            <a
              routerLink="/dashboard/analytics"
              class="text-xs font-semibold text-[#10B981] hover:text-[#34D399] whitespace-nowrap"
            >
              View holdings →
            </a>
          </div>
          <app-allocation-donut-chart [assets]="treasury.activeAssets()" />
        </div>
      </div>

      <!-- Bottom Row: AI Brief + Active Alerts -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div class="lg:col-span-7 p-4 sm:p-6 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-4 flex flex-col justify-between">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px] text-[#10B981]">insights</mat-icon>
                <h2 class="text-sm sm:text-base font-semibold text-[#F8FAFC]">Treasury Intelligence Brief</h2>
              </div>
              <span class="text-xs text-[#8FA3BC]">
                {{ treasury.mode() === 'demo' ? 'Simulated Insight' : 'Wallet Summary' }}
              </span>
            </div>

            @if (treasury.mode() === 'demo') {
              <p class="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                SOL currently makes up <span class="text-[#F8FAFC] font-semibold font-mono-tabular">53.67%</span> ($670,080) of your simulated treasury, breaching your 50.0% Single-Asset Concentration Cap by 3.67%. Liquid USDC stands at <span class="text-[#10B981] font-semibold font-mono-tabular">25.03%</span> ($312,500), maintaining a healthy operational buffer.
              </p>
            } @else if (treasury.isLoadingWalletPortfolio()) {
              <p class="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                Retrieving live SOL and SPL token balances from Solana Mainnet...
              </p>
            } @else if (!treasury.hasNonZeroAssets()) {
              <p class="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                Your connected Solana wallet currently shows <span class="text-[#F8FAFC] font-semibold font-mono-tabular">&#36;0.00</span> across <span class="text-[#F8FAFC] font-semibold">0 active token balances</span>. Any SOL or SPL assets added to this wallet will reflect automatically upon refresh.
              </p>
            } @else {
              <p class="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                Your connected Solana wallet holds <span class="text-[#F8FAFC] font-semibold">{{ treasury.activeAssets().length }} active asset(s)</span> valued at <span class="text-[#10B981] font-semibold font-mono-tabular">&#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}</span>@if (treasury.topAsset(); as top) {<span>, led by <span class="text-[#F8FAFC] font-semibold">{{ top.symbol }}</span> ({{ top.allocationPct.toFixed(1) }}%)</span>}. Open the AI Copilot or Scenario Simulator to test exposure.
              </p>
            }
          </div>

          <div class="flex flex-wrap gap-2.5 pt-2 border-t border-slate-400/10">
            <a
              routerLink="/dashboard/assistant"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#142338] hover:bg-[#1B2E49] border border-slate-400/15 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap"
            >
              <span>Run concentration analysis</span>
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
            </a>
            <a
              routerLink="/dashboard/policies"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-transparent hover:bg-[#142338] border border-slate-400/15 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
            >
              <span>Review policies</span>
            </a>
          </div>
        </div>

        <div class="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm sm:text-base font-semibold text-[#F8FAFC]">Active Monitoring Alerts</h2>
            <a
              routerLink="/dashboard/policies"
              class="text-xs font-semibold text-[#10B981] hover:text-[#34D399] whitespace-nowrap"
            >
              Manage →
            </a>
          </div>

          @if (treasury.alerts().length === 0) {
            <div class="py-4 text-xs text-[#94A3B8] space-y-2 border-t border-slate-400/10">
              <p>No active alerts configured for this connected wallet yet.</p>
              <a
                routerLink="/dashboard/policies"
                class="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:text-[#34D399]"
              >
                <span>Create custom wallet alert</span>
                <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">arrow_forward</mat-icon>
              </a>
            </div>
          } @else {
            <div class="divide-y divide-slate-400/10 border-t border-slate-400/10">
              @for (alert of treasury.alerts().slice(0, 3); track alert.id) {
                <div class="py-3 flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-[#F8FAFC] truncate">
                      {{ alert.title }}
                    </div>
                    <div class="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                      {{ alert.condition }}
                    </div>
                  </div>
                  <span
                    class="text-[11px] font-semibold shrink-0"
                    [class]="alert.triggered ? 'text-[#F59E0B]' : 'text-[#10B981]'"
                  >
                    {{ alert.triggered ? 'Triggered' : 'Watching' }}
                  </span>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class DashboardOverview {
  readonly treasury = inject(TreasuryService);
  readonly timeframes: TimeframeKey[] = ['7D', '30D', '90D', '1Y'];
}
