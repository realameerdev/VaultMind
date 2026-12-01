import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import {TreasuryAsset} from '../../core/models/treasury.models';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-allocation-donut-chart',
  template: `
    <div class="flex flex-col sm:flex-row items-center gap-6">
      <div class="relative w-44 h-44 shrink-0">
        <svg viewBox="0 0 180 180" class="w-full h-full -rotate-90" role="img" aria-label="Portfolio allocation donut chart">
          <circle
            cx="90"
            cy="90"
            r="68"
            fill="none"
            stroke="rgba(148, 163, 184, 0.1)"
            stroke-width="18"
          />
          @for (seg of segments(); track seg.symbol) {
            <circle
              cx="90"
              cy="90"
              r="68"
              fill="none"
              [attr.stroke]="seg.color"
              [attr.stroke-width]="hoveredSymbol() === seg.symbol ? 22 : 18"
              [attr.stroke-dasharray]="seg.dashArray"
              [attr.stroke-dashoffset]="seg.dashOffset"
              class="transition-all duration-200 cursor-pointer"
              (mouseenter)="hoveredSymbol.set(seg.symbol)"
              (mouseleave)="hoveredSymbol.set(null)"
            />
          }
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
          @if (focusedAsset(); as asset) {
            <span class="text-xs font-medium text-[#94A3B8]">{{ asset.symbol }}</span>
            <span class="text-lg font-bold text-[#F8FAFC] font-mono-tabular">
              {{ asset.allocationPct.toFixed(1) }}%
            </span>
          } @else {
            <span class="text-xs font-medium text-[#94A3B8]">Assets</span>
            <span class="text-lg font-bold text-[#F8FAFC] font-mono-tabular">
              {{ assets().length }}
            </span>
          }
        </div>
      </div>

      <div class="w-full space-y-2.5">
        @for (asset of assets(); track asset.id) {
          <button
            type="button"
            class="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-transparent hover:border-slate-400/15 hover:bg-[#142238] transition-colors text-left"
            (mouseenter)="hoveredSymbol.set(asset.symbol)"
            (mouseleave)="hoveredSymbol.set(null)"
          >
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="w-2.5 h-2.5 rounded-sm shrink-0"
                [style.background-color]="asset.color"
              ></span>
              <span class="text-sm font-semibold text-[#F8FAFC]">{{ asset.symbol }}</span>
              <span class="text-xs text-[#64748B] truncate">{{ asset.name }}</span>
            </div>
            <div class="text-right shrink-0 ml-3">
              <span class="text-sm font-semibold text-[#F8FAFC] font-mono-tabular">
                {{ asset.allocationPct.toFixed(2) }}%
              </span>
            </div>
          </button>
        }
      </div>
    </div>
  `,
})
export class AllocationDonutChart {
  readonly assets = input.required<TreasuryAsset[]>();
  readonly hoveredSymbol = signal<string | null>(null);

  private readonly circumference = 2 * Math.PI * 68;

  readonly segments = computed(() => {
    let offset = 0;
    return this.assets().map((asset) => {
      const length = (asset.allocationPct / 100) * this.circumference;
      const gap = this.assets().length > 1 ? 2.5 : 0;
      const segLength = Math.max(length - gap, 0);
      const dashArray = `${segLength} ${this.circumference - segLength}`;
      const dashOffset = -offset;
      offset += length;
      return {
        ...asset,
        dashArray,
        dashOffset,
      };
    });
  });

  readonly focusedAsset = computed(() => {
    const sym = this.hoveredSymbol();
    if (!sym) return this.assets()[0] ?? null;
    return this.assets().find((a) => a.symbol === sym) ?? null;
  });
}
