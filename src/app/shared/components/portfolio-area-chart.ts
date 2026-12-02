import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import {HistoryPoint} from '../../core/models/treasury.models';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-portfolio-area-chart',
  template: `
    <div class="relative w-full select-none">
      <svg
        [attr.viewBox]="'0 0 ' + width + ' ' + height()"
        class="w-full h-auto overflow-visible"
        role="img"
        aria-label="Portfolio historical performance chart"
        (mouseleave)="hoveredIndex.set(null)"
      >
        <defs>
          <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#10B981" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- Horizontal reference grid lines -->
        @for (line of gridLines(); track line.y) {
          <line
            [attr.x1]="compact() ? 8 : padLeft"
            [attr.x2]="width - (compact() ? 8 : padRight)"
            [attr.y1]="line.y"
            [attr.y2]="line.y"
            stroke="rgba(148, 163, 184, 0.14)"
            stroke-dasharray="3 4"
            stroke-width="1"
          />
          @if (!compact()) {
            <text
              [attr.x]="padLeft - 8"
              [attr.y]="line.y + 4"
              text-anchor="end"
              fill="#8FA3BC"
              font-size="11.5"
              class="font-mono-tabular"
            >
              {{ line.label }}
            </text>
          }
        }

        <!-- Area fill -->
        @if (areaPath()) {
          <path [attr.d]="areaPath()" [attr.fill]="'url(#' + gradientId + ')'" />
        }

        <!-- Line stroke -->
        @if (linePath()) {
          <path
            [attr.d]="linePath()"
            fill="none"
            stroke="#10B981"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        }

        <!-- X-axis labels -->
        @if (!compact()) {
          @for (pt of plottedPoints(); track pt.label; let idx = $index) {
            @if (idx === 0 || idx === plottedPoints().length - 1 || idx % labelStep() === 0) {
              <text
                [attr.x]="pt.x"
                [attr.y]="height() - 5"
                text-anchor="middle"
                fill="#8FA3BC"
                font-size="11.5"
              >
                {{ pt.label }}
              </text>
            }
          }
        }

        <!-- Active point & crosshair -->
        @if (activePoint(); as active) {
          <line
            [attr.x1]="active.x"
            [attr.x2]="active.x"
            [attr.y1]="padTop"
            [attr.y2]="height() - (compact() ? 10 : padBottom)"
            stroke="rgba(148, 163, 184, 0.28)"
            stroke-width="1"
          />
          <circle
            [attr.cx]="active.x"
            [attr.cy]="active.y"
            r="5.5"
            fill="#10B981"
            stroke="#07111F"
            stroke-width="2"
          />
        }

        <!-- Invisible hover & touch columns -->
        @for (pt of plottedPoints(); track pt.label; let idx = $index) {
          <rect
            [attr.x]="pt.x - hitWidth() / 2"
            [attr.y]="padTop"
            [attr.width]="hitWidth()"
            [attr.height]="height() - padTop - (compact() ? 10 : padBottom)"
            fill="transparent"
            class="cursor-crosshair"
            (mouseenter)="hoveredIndex.set(idx)"
            (click)="hoveredIndex.set(idx)"
          />
        }
      </svg>

      <!-- Floating readout bar -->
      @if (activePoint(); as active) {
        <div
          class="mt-2 flex items-center justify-between text-xs text-[#94A3B8] border-t border-slate-400/12 pt-2"
        >
          <span>{{ active.label }}</span>
          <span class="font-mono-tabular font-semibold text-[#F8FAFC]">
            {{ formatCurrency(active.value) }}
          </span>
        </div>
      }
    </div>
  `,
})
export class PortfolioAreaChart {
  readonly data = input.required<HistoryPoint[]>();
  readonly compact = input<boolean>(false);

  readonly width = 560;
  readonly height = computed(() => (this.compact() ? 145 : 220));
  readonly padLeft = 60;
  readonly padRight = 14;
  readonly padTop = 14;
  readonly padBottom = 28;
  readonly gradientId = `vm-area-grad-${Math.random().toString(36).slice(2, 8)}`;

  readonly hoveredIndex = signal<number | null>(null);

  readonly labelStep = computed(() => {
    const len = this.data().length;
    return len > 6 ? 2 : 1;
  });

  readonly plottedPoints = computed(() => {
    const pts = this.data();
    if (pts.length === 0) return [];

    const effectivePadLeft = this.compact() ? 8 : this.padLeft;
    const effectivePadRight = this.compact() ? 8 : this.padRight;
    const effectivePadBottom = this.compact() ? 10 : this.padBottom;
    const chartW = this.width - effectivePadLeft - effectivePadRight;
    const chartH = this.height() - this.padTop - effectivePadBottom;

    const values = pts.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || Math.max(max * 0.1, 1);
    const paddedMin = min - range * 0.15;
    const paddedMax = max + range * 0.1;
    const totalRange = paddedMax - paddedMin || 1;

    return pts.map((pt, i) => {
      const x =
        pts.length === 1
          ? effectivePadLeft + chartW / 2
          : effectivePadLeft + (i / (pts.length - 1)) * chartW;
      const y =
        this.padTop +
        chartH -
        ((pt.value - paddedMin) / totalRange) * chartH;
      return {...pt, x, y};
    });
  });

  readonly hitWidth = computed(() => {
    const len = Math.max(this.plottedPoints().length, 1);
    return (this.width - (this.compact() ? 16 : this.padLeft)) / len;
  });

  readonly linePath = computed(() => {
    const pts = this.plottedPoints();
    if (pts.length === 0) return '';
    if (pts.length === 1) {
      return `M ${pts[0].x - 20} ${pts[0].y} L ${pts[0].x + 20} ${pts[0].y}`;
    }

    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = (curr.x + next.x) / 2;
      d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
    }
    return d;
  });

  readonly areaPath = computed(() => {
    const pts = this.plottedPoints();
    if (pts.length < 2) return '';
    const bottomY = this.height() - (this.compact() ? 10 : this.padBottom);
    return `${this.linePath()} L ${pts[pts.length - 1].x} ${bottomY} L ${pts[0].x} ${bottomY} Z`;
  });

  readonly gridLines = computed(() => {
    const pts = this.data();
    if (pts.length === 0) return [];
    const values = pts.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || Math.max(max * 0.1, 1);
    const paddedMin = min - range * 0.15;
    const paddedMax = max + range * 0.1;

    const effectivePadBottom = this.compact() ? 10 : this.padBottom;
    const chartH = this.height() - this.padTop - effectivePadBottom;

    return [0, 0.5, 1].map((ratio) => {
      const val = paddedMin + (paddedMax - paddedMin) * (1 - ratio);
      const y = this.padTop + chartH * ratio;
      return {
        y,
        label:
          val >= 1_000_000
            ? `$${(val / 1_000_000).toFixed(2)}M`
            : `$${Math.round(val / 1000)}k`,
      };
    });
  });

  readonly activePoint = computed(() => {
    const pts = this.plottedPoints();
    if (pts.length === 0) return null;
    const idx = this.hoveredIndex();
    if (idx !== null && pts[idx]) return pts[idx];
    return pts[pts.length - 1];
  });

  formatCurrency(val: number): string {
    return `$${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
}
