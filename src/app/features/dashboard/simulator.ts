import {ChangeDetectionStrategy, Component, computed, effect, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {SCENARIO_PRESETS} from '../../core/data/demo-treasury.data';
import {ScenarioPreset} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-simulator',
  imports: [MatIconModule],
  template: `
    <div class="max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Market Scenario Simulator
          </h1>
          <p class="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Model asset price shocks to evaluate treasury drawdown, allocation, and policy thresholds.
          </p>
        </div>

        <button
          type="button"
          (click)="resetShocks()"
          class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-[#0F1C2E] hover:bg-[#142338] border border-slate-400/18 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">restart_alt</mat-icon>
          <span>Reset Shocks (0%)</span>
        </button>
      </div>

      <!-- Preset Scenarios -->
      <div class="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        @for (preset of presets; track preset.id) {
          <button
            type="button"
            (click)="applyPreset(preset)"
            class="p-3.5 sm:p-4 rounded-2xl border text-left transition-colors min-w-0"
            [class]="
              activePresetId() === preset.id
                ? 'bg-[#142338] border-[#10B981]/50'
                : 'bg-[#0F1C2E] border-slate-400/14 hover:border-slate-400/30'
            "
          >
            <div class="flex items-center justify-between gap-1.5">
              <span class="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                {{ preset.name }}
              </span>
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981] shrink-0">
                play_arrow
              </mat-icon>
            </div>
            <p class="text-[11px] sm:text-xs text-[#94A3B8] mt-1 leading-snug line-clamp-2">
              {{ preset.description }}
            </p>
          </button>
        }
      </div>

      <!-- Main Simulation Workspace -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <!-- Sliders -->
        <div class="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-4">
          <h2 class="text-sm sm:text-base font-semibold text-[#F8FAFC]">Asset Price Adjustments</h2>

          @if (treasury.activeAssets().length === 0) {
            <div class="py-3 border-t border-slate-400/10 text-xs text-[#94A3B8] leading-relaxed">
              Your connected wallet currently holds &#36;0.00 across 0 active token balances. Asset sliders appear automatically once your wallet holds SOL or SPL tokens.
            </div>
          } @else {
            <div class="space-y-4">
              @for (asset of treasury.activeAssets(); track asset.id) {
                @let shock = getShock(asset.symbol);
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between text-xs sm:text-sm">
                    <div class="flex items-center gap-2 min-w-0">
                      <span
                        class="w-2.5 h-2.5 rounded-sm shrink-0"
                        [style.background-color]="asset.color"
                      ></span>
                      <span class="font-semibold text-[#F8FAFC]">{{ asset.symbol }}</span>
                      <span class="text-xs text-[#8FA3BC] truncate">{{ asset.name }}</span>
                    </div>
                    <span
                      class="font-mono-tabular font-semibold shrink-0 ml-2"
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
                    class="w-full h-2 accent-[#10B981] cursor-pointer"
                  />

                  <div class="flex justify-between text-[11px] text-[#8FA3BC] font-mono-tabular">
                    <span>-80%</span>
                    <span>0%</span>
                    <span>+100%</span>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Projected Impact Summary -->
        <div class="lg:col-span-7 space-y-4 sm:space-y-6">
          <!-- KPI Impact Strip -->
          <div class="grid grid-cols-3 gap-2.5 sm:gap-4">
            <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 min-w-0">
              <div class="text-[11px] sm:text-xs text-[#94A3B8] truncate">Baseline</div>
              <div class="text-[14px] min-[400px]:text-base sm:text-xl font-bold text-[#F8FAFC] font-mono-tabular mt-1 truncate">
                &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>

            <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 min-w-0">
              <div class="text-[11px] sm:text-xs text-[#94A3B8] truncate">Projected</div>
              <div class="text-[14px] min-[400px]:text-base sm:text-xl font-bold text-[#F8FAFC] font-mono-tabular mt-1 truncate">
                &#36;{{ projectedTotal().toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>

            <div class="p-3.5 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 min-w-0">
              <div class="text-[11px] sm:text-xs text-[#94A3B8] truncate">Net Impact</div>
              <div
                class="text-[14px] min-[400px]:text-base sm:text-xl font-bold font-mono-tabular mt-1 truncate"
                [class]="
                  deltaUsd() > 0
                    ? 'text-[#10B981]'
                    : deltaUsd() < 0
                      ? 'text-[#F87171]'
                      : 'text-[#94A3B8]'
                "
              >
                {{ deltaUsd() >= 0 ? '+' : '' }}{{ deltaPct().toFixed(1) }}%
              </div>
              <div class="text-[11px] font-mono-tabular text-[#94A3B8] truncate">
                {{ deltaUsd() >= 0 ? '+$' : '-$' }}{{ Math.abs(deltaUsd()).toLocaleString('en-US', {maximumFractionDigits: 0}) }}
              </div>
            </div>
          </div>

          <!-- Asset-by-Asset Projection Table -->
          <div class="rounded-2xl bg-[#0F1C2E] border border-slate-400/14 overflow-hidden">
            <div class="px-4 sm:px-6 py-3.5 border-b border-slate-400/12 flex items-center justify-between">
              <h2 class="text-sm font-semibold text-[#F8FAFC]">Post-Shock Breakdown</h2>
              <span class="text-xs text-[#8FA3BC]">Simulated Outcome</span>
            </div>

            <div class="divide-y divide-slate-400/10">
              @for (row of projectedRows(); track row.id) {
                <div class="px-4 sm:px-6 py-3.5 grid grid-cols-2 sm:grid-cols-[1.5fr_1fr_1fr] items-center gap-2.5 text-sm">
                  <div class="col-span-2 sm:col-span-1 flex items-center gap-2.5 min-w-0">
                    <span
                      class="w-2.5 h-2.5 rounded-sm shrink-0"
                      [style.background-color]="row.color"
                    ></span>
                    <div class="min-w-0 flex sm:block items-baseline gap-2">
                      <div class="font-semibold text-[#F8FAFC]">{{ row.symbol }}</div>
                      <div class="text-xs text-[#8FA3BC] font-mono-tabular">
                        {{ row.shock >= 0 ? '+' : '' }}{{ row.shock }}% shock
                      </div>
                    </div>
                  </div>

                  <div class="sm:text-right font-mono-tabular">
                    <div class="text-[11px] text-[#94A3B8]">Post-Shock Share</div>
                    <div class="text-sm font-semibold text-[#F8FAFC]">
                      {{ row.newPct.toFixed(2) }}%
                    </div>
                  </div>

                  <div class="text-right font-mono-tabular">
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
          <div class="p-4 sm:p-5 rounded-2xl bg-[#0F1C2E] border border-slate-400/14 space-y-2">
            <div class="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">shield</mat-icon>
              <span>Post-Shock Policy Check</span>
            </div>
            <p class="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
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

  private lastMode: string | null = null;

  constructor() {
    effect(() => {
      const m = this.treasury.mode();
      if (this.lastMode !== m) {
        this.lastMode = m;
        if (m === 'wallet') {
          this.activePresetId.set(null);
          this.shocks.set({});
        } else {
          this.activePresetId.set('btc-20-decline');
          this.shocks.set({SOL: -24, USDC: 0, BTC: -20, ETH: -18});
        }
      }
    });
  }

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
    this.shocks.set({});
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
