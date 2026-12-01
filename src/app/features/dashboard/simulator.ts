import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {SCENARIO_PRESETS} from '../../core/data/demo-treasury.data';
import {ScenarioPreset} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-simulator',
  imports: [MatIconModule],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-[#F8FAFC]">Market Scenario Simulator</h1>
          <p class="text-sm text-[#94A3B8] mt-0.5">
            Model asset price shocks to evaluate treasury drawdown, post-shock allocation, and policy thresholds.
          </p>
        </div>

        <button
          type="button"
          (click)="resetShocks()"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">restart_alt</mat-icon>
          <span>Reset Shocks (0%)</span>
        </button>
      </div>

      <!-- Preset Scenarios -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        @for (preset of presets; track preset.id) {
          <button
            type="button"
            (click)="applyPreset(preset)"
            class="p-4 rounded-[18px] border text-left transition-all"
            [class]="
              activePresetId() === preset.id
                ? 'bg-[#142238] border-[#10B981]/50'
                : 'bg-[#101D30] border-slate-400/15 hover:border-slate-400/30'
            "
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-[#F8FAFC]">{{ preset.name }}</span>
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#10B981]">play_arrow</mat-icon>
            </div>
            <p class="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
              {{ preset.description }}
            </p>
          </button>
        }
      </div>

      <!-- Main Simulation Workspace -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Sliders -->
        <div class="lg:col-span-5 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-5">
          <h2 class="text-base font-semibold text-[#F8FAFC]">Asset Price Adjustments</h2>

          <div class="space-y-5">
            @for (asset of treasury.activeAssets(); track asset.id) {
              @let shock = getShock(asset.symbol);
              <div class="space-y-2">
                <div class="flex items-center justify-between text-sm">
                  <div class="flex items-center gap-2">
                    <span
                      class="w-2.5 h-2.5 rounded-sm shrink-0"
                      [style.background-color]="asset.color"
                    ></span>
                    <span class="font-semibold text-[#F8FAFC]">{{ asset.symbol }}</span>
                    <span class="text-xs text-[#64748B]">{{ asset.name }}</span>
                  </div>
                  <span
                    class="font-mono-tabular font-semibold"
                    [class]="
                      shock > 0
                        ? 'text-[#10B981]'
                        : shock < 0
                          ? 'text-[#F87171]'
                          : 'text-[#94A3B8]'
                    "
                  >
                    {{ shock > 0 ? '+' : '' }}{{ shock }}%
                  </span>
                </div>

                <input
                  type="range"
                  min="-80"
                  max="100"
                  step="1"
                  [value]="shock"
                  [attr.aria-label]="'Price shock percentage for ' + asset.symbol"
                  (input)="onShockInput(asset.symbol, $event)"
                  class="w-full accent-[#10B981] cursor-pointer"
                />

                <div class="flex justify-between text-[11px] text-[#64748B] font-mono-tabular">
                  <span>-80%</span>
                  <span>0%</span>
                  <span>+100%</span>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Projected Impact Summary -->
        <div class="lg:col-span-7 space-y-6">
          <!-- KPI Impact Strip -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15">
              <div class="text-xs text-[#94A3B8]">Baseline Value</div>
              <div class="text-xl font-bold text-[#F8FAFC] font-mono-tabular mt-1">
                &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>

            <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15">
              <div class="text-xs text-[#94A3B8]">Projected Value</div>
              <div class="text-xl font-bold text-[#F8FAFC] font-mono-tabular mt-1">
                &#36;{{ projectedTotal().toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>

            <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15">
              <div class="text-xs text-[#94A3B8]">Net Scenario Impact</div>
              <div
                class="text-xl font-bold font-mono-tabular mt-1"
                [class]="
                  deltaUsd() > 0
                    ? 'text-[#10B981]'
                    : deltaUsd() < 0
                      ? 'text-[#F87171]'
                      : 'text-[#94A3B8]'
                "
              >
                {{ deltaUsd() >= 0 ? '+' : '' }}{{ deltaPct().toFixed(2) }}%
              </div>
              <div class="text-xs font-mono-tabular text-[#94A3B8]">
                {{ deltaUsd() >= 0 ? '+$' : '-$' }}{{ Math.abs(deltaUsd()).toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>
          </div>

          <!-- Asset-by-Asset Projection Table -->
          <div class="rounded-[20px] bg-[#101D30] border border-slate-400/15 overflow-hidden">
            <div class="px-6 py-4 border-b border-slate-400/15 flex items-center justify-between">
              <h2 class="text-sm font-semibold text-[#F8FAFC]">Post-Shock Treasury Breakdown</h2>
              <span class="text-xs text-[#64748B]">Simulated Outcome</span>
            </div>

            <div class="divide-y divide-slate-400/10">
              @for (row of projectedRows(); track row.id) {
                <div class="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
                  <div class="flex items-center gap-3 min-w-[140px]">
                    <span
                      class="w-2.5 h-2.5 rounded-sm shrink-0"
                      [style.background-color]="row.color"
                    ></span>
                    <div>
                      <div class="font-semibold text-[#F8FAFC]">{{ row.symbol }}</div>
                      <div class="text-xs text-[#64748B] font-mono-tabular">
                        {{ row.shock >= 0 ? '+' : '' }}{{ row.shock }}% shock
                      </div>
                    </div>
                  </div>

                  <div class="text-right font-mono-tabular">
                    <div class="text-xs text-[#94A3B8]">Post-Shock Share</div>
                    <div class="text-sm font-semibold text-[#F8FAFC]">
                      {{ row.newPct.toFixed(2) }}%
                    </div>
                  </div>

                  <div class="text-right font-mono-tabular min-w-[120px]">
                    <div class="text-sm font-semibold text-[#F8FAFC]">
                      &#36;{{ row.newValue.toLocaleString('en-US', {maximumFractionDigits: 0}) }}
                    </div>
                    <div
                      class="text-xs"
                      [class]="row.diff >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'"
                    >
                      {{ row.diff >= 0 ? '+$' : '-$' }}{{ Math.abs(row.diff).toLocaleString('en-US', {maximumFractionDigits: 0}) }}
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Automated Policy Evaluation under Shock -->
          <div class="p-5 rounded-[20px] bg-[#142238] border border-slate-400/15 space-y-2.5">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">shield</mat-icon>
              <span>Post-Shock Policy Check</span>
            </div>
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              @if (projectedStablePct() >= 20) {
                Stablecoin liquidity reserve adjusts to <strong class="text-[#F8FAFC] font-mono-tabular">{{ projectedStablePct().toFixed(2) }}%</strong>, remaining above your 20% minimum reserve threshold.
              } @else {
                Stablecoin liquidity reserve falls to <strong class="text-[#F59E0B] font-mono-tabular">{{ projectedStablePct().toFixed(2) }}%</strong>, dipping below your 20% minimum threshold.
              }
              @if (projectedTopAsset(); as top) {
                Largest single-asset weight becomes <strong class="text-[#F8FAFC]">{{ top.symbol }}</strong> at <strong class="font-mono-tabular" [class]="top.newPct > 50 ? 'text-[#F59E0B]' : 'text-[#10B981]'">{{ top.newPct.toFixed(2) }}%</strong>.
              }
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardSimulator {
  readonly treasury = inject(TreasuryService);
  readonly presets = SCENARIO_PRESETS;
  readonly Math = Math;

  readonly activePresetId = signal<string | null>('btc-20-decline');
  readonly shocks = signal<Record<string, number>>({
    SOL: -24,
    USDC: 0,
    BTC: -20,
    ETH: -18,
  });

  getShock(symbol: string): number {
    return this.shocks()[symbol] ?? 0;
  }

  onShockInput(symbol: string, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    this.activePresetId.set(null);
    this.shocks.update((map) => ({...map, [symbol]: val}));
  }

  applyPreset(preset: ScenarioPreset): void {
    this.activePresetId.set(preset.id);
    this.shocks.set({...preset.shocks});
  }

  resetShocks(): void {
    this.activePresetId.set(null);
    this.shocks.set({SOL: 0, USDC: 0, BTC: 0, ETH: 0});
  }

  readonly projectedRows = computed(() => {
    const assets = this.treasury.activeAssets();
    const raw = assets.map((a) => {
      const baseVal = a.valueUsd ?? 0;
      const shock = this.getShock(a.symbol);
      const newValue = Math.max(0, baseVal * (1 + shock / 100));
      return {
        ...a,
        shock,
        newValue,
        diff: newValue - baseVal,
      };
    });
    const total = raw.reduce((s, r) => s + r.newValue, 0);
    return raw.map((r) => ({
      ...r,
      newPct: total > 0 ? (r.newValue / total) * 100 : 0,
    }));
  });

  readonly projectedTotal = computed(() =>
    this.projectedRows().reduce((s, r) => s + r.newValue, 0),
  );

  readonly deltaUsd = computed(
    () => this.projectedTotal() - this.treasury.totalValueUsd(),
  );

  readonly deltaPct = computed(() => {
    const base = this.treasury.totalValueUsd();
    if (base <= 0) return 0;
    return (this.deltaUsd() / base) * 100;
  });

  readonly projectedStablePct = computed(() => {
    const total = this.projectedTotal();
    if (total <= 0) return 0;
    const stable = this.projectedRows()
      .filter((r) => r.symbol === 'USDC' || r.symbol === 'USDT')
      .reduce((s, r) => s + r.newValue, 0);
    return (stable / total) * 100;
  });

  readonly projectedTopAsset = computed(() => {
    const sorted = [...this.projectedRows()].sort((a, b) => b.newValue - a.newValue);
    return sorted[0] ?? null;
  });
}
