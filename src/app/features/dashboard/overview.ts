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
    <div class="space-y-6 max-w-7xl mx-auto">
      <!-- Page Title -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-[#F8FAFC]">Treasury Overview</h1>
          <p class="text-sm text-[#94A3B8] mt-0.5">
            Consolidated portfolio valuation, liquidity reserves, and active policy status.
          </p>
        </div>
        <div class="flex items-center gap-2.5">
          <a
            routerLink="/dashboard/simulator"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981]">tune</mat-icon>
            <span>Simulate Scenario</span>
          </a>
          <a
            routerLink="/dashboard/assistant"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-xs font-bold transition-colors"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">smart_toy</mat-icon>
            <span>Ask AI Copilot</span>
          </a>
        </div>
      </div>

      <!-- KPI Strip -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1.5">
          <div class="text-xs text-[#94A3B8]">Total Treasury Value</div>
          @if (treasury.mode() === 'wallet' && treasury.isLoadingWalletPortfolio()) {
            <div class="h-8 w-36 rounded-lg bg-[#142238] animate-pulse mt-1"></div>
            <div class="text-xs text-[#64748B]">Fetching Helius &amp; CoinGecko...</div>
          } @else {
            <div class="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
              &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
            </div>
            <div class="text-xs font-medium text-[#10B981] font-mono-tabular">
              @if (treasury.mode() === 'demo') {
                +{{ treasury.timeframeDelta().pct.toFixed(2) }}% ({{ treasury.timeframe() }} Demo)
              } @else if (treasury.walletPortfolio(); as wp) {
                {{ wp.pricedAssetCount }} priced · {{ wp.unpricedAssetCount }} unpriced
              } @else {
                Live Solana Mainnet
              }
            </div>
          }
        </div>

        <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1.5">
          <div class="text-xs text-[#94A3B8]">Liquid Stablecoin Reserve</div>
          <div class="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {{ treasury.stablecoinReservePct().toFixed(2) }}%
          </div>
          <div
            class="text-xs font-medium"
            [class]="treasury.stablecoinReservePct() >= 20 ? 'text-[#10B981]' : 'text-[#F59E0B]'"
          >
            {{ treasury.stablecoinReservePct() >= 20 ? 'Meets 20% Reserve Policy' : 'Below 20% Reserve Target' }}
          </div>
        </div>

        <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1.5">
          <div class="text-xs text-[#94A3B8]">Top Asset Exposure</div>
          <div class="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            @if (treasury.topAsset(); as top) {
              {{ top.symbol }} · {{ top.allocationPct.toFixed(1) }}%
            } @else {
              —
            }
          </div>
          <div
            class="text-xs font-medium"
            [class]="(treasury.topAsset()?.allocationPct ?? 0) > 50 ? 'text-[#F59E0B]' : 'text-[#10B981]'"
          >
            {{
              (treasury.topAsset()?.allocationPct ?? 0) > 50
                ? 'Above 50% Concentration Cap'
                : 'Within Concentration Cap'
            }}
          </div>
        </div>

        <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1.5">
          <div class="text-xs text-[#94A3B8]">Policy Health</div>
          <div class="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {{ treasury.compliantPolicyCount() }}/{{ treasury.policies().length }}
          </div>
          <div
            class="text-xs font-medium"
            [class]="treasury.attentionPolicyCount() > 0 ? 'text-[#F59E0B]' : 'text-[#10B981]'"
          >
            {{
              treasury.attentionPolicyCount() > 0
                ? treasury.attentionPolicyCount() + ' rule(s) need attention'
                : 'All active rules compliant'
            }}
          </div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-7 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 class="text-base font-semibold text-[#F8FAFC]">Portfolio Trajectory</h2>
              <p class="text-xs text-[#94A3B8] mt-0.5">
                {{ treasury.mode() === 'demo' ? 'Simulated historical performance' : 'Current live SOL valuation' }}
              </p>
            </div>

            @if (treasury.mode() === 'demo') {
              <div class="inline-flex items-center p-1 rounded-xl bg-[#0B1728] border border-slate-400/15">
                @for (tf of timeframes; track tf) {
                  <button
                    type="button"
                    (click)="treasury.setTimeframe(tf)"
                    class="px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
                    [class]="
                      treasury.timeframe() === tf
                        ? 'bg-[#142238] text-[#10B981]'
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

        <div class="lg:col-span-5 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-5">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-[#F8FAFC]">Asset Allocation</h2>
            <a
              routerLink="/dashboard/analytics"
              class="text-xs font-semibold text-[#10B981] hover:text-[#34D399]"
            >
              View holdings
            </a>
          </div>
          <app-allocation-donut-chart [assets]="treasury.activeAssets()" />
        </div>
      </div>

      <!-- Bottom Row: AI Brief + Active Alerts -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-7 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <span class="w-8 h-8 rounded-xl bg-[#142238] border border-slate-400/15 flex items-center justify-center text-[#10B981]">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">insights</mat-icon>
              </span>
              <h2 class="text-base font-semibold text-[#F8FAFC]">Treasury Intelligence Brief</h2>
            </div>
            <span class="text-xs text-[#64748B]">
              {{ treasury.mode() === 'demo' ? 'Simulated Insight' : 'Wallet Summary' }}
            </span>
          </div>

          @if (treasury.mode() === 'demo') {
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              SOL currently makes up <span class="text-[#F8FAFC] font-semibold font-mono-tabular">53.67%</span> ($670,080) of your simulated treasury, breaching your 50.0% Single-Asset Concentration Cap by 3.67%. Liquid USDC stands at <span class="text-[#10B981] font-semibold font-mono-tabular">25.03%</span> ($312,500), maintaining a healthy operational buffer.
            </p>
          } @else {
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              Your connected Solana wallet holds <span class="text-[#F8FAFC] font-semibold font-mono-tabular">{{ treasury.activeAssets()[0]?.balance ?? 0 }} SOL</span> valued at <span class="text-[#10B981] font-semibold font-mono-tabular">&#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {maximumFractionDigits: 2}) }}</span>. Open the AI Copilot or Scenario Simulator to test downside exposure.
            </p>
          }

          <div class="flex flex-wrap gap-2.5 pt-1">
            <a
              routerLink="/dashboard/assistant"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/15 text-xs font-semibold text-[#F8FAFC] transition-colors"
            >
              <span>Run concentration analysis</span>
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
            </a>
            <a
              routerLink="/dashboard/policies"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1728] hover:bg-[#142238] border border-slate-400/15 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <span>Review treasury policies</span>
            </a>
          </div>
        </div>

        <div class="lg:col-span-5 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-[#F8FAFC]">Active Monitoring Alerts</h2>
            <a
              routerLink="/dashboard/policies"
              class="text-xs font-semibold text-[#10B981] hover:text-[#34D399]"
            >
              Manage
            </a>
          </div>

          <div class="space-y-2.5">
            @for (alert of treasury.alerts().slice(0, 3); track alert.id) {
              <div
                class="p-3.5 rounded-xl bg-[#0B1728] border flex items-start justify-between gap-3"
                [class]="
                  alert.triggered
                    ? 'border-amber-500/35'
                    : 'border-slate-400/10'
                "
              >
                <div class="min-w-0">
                  <div class="text-xs font-semibold text-[#F8FAFC] truncate">
                    {{ alert.title }}
                  </div>
                  <div class="text-[11px] text-[#94A3B8] mt-0.5">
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
        </div>
      </div>
    </div>
  `,
})
export class DashboardOverview {
  readonly treasury = inject(TreasuryService);
  readonly timeframes: TimeframeKey[] = ['7D', '30D', '90D', '1Y'];
}
