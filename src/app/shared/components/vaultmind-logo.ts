import {ChangeDetectionStrategy, Component, input} from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-vaultmind-logo',
  template: `
    <span class="inline-flex items-center gap-2.5 select-none">
      <!-- Geometric V-cut shield mark inspired by the uploaded brand emblem & dark-grid badge -->
      <span
        class="inline-flex items-center justify-center rounded-[10px] bg-[#10B981] shrink-0 shadow-sm"
        [class]="size() === 'lg' ? 'w-11 h-11 rounded-[12px]' : 'w-8 h-8 rounded-[9px]'"
      >
        <svg
          [attr.width]="size() === 'lg' ? 26 : 19"
          [attr.height]="size() === 'lg' ? 26 : 19"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <!-- Left curved shield body with negative-space V diagonal cut -->
          <path
            d="M5.5 7.2C5.5 5.4 7.1 4.2 8.9 4.6C12.8 5.4 16.5 6.8 19.6 8.8L14.9 22.8L9.6 8.2H5.8L12.6 26.8C9.1 27.4 5.5 25.8 5.5 22.4V7.2Z"
            fill="#07111F"
          />
          <!-- Right geometric wing completing the V emblem -->
          <path
            d="M21.9 10.6C24.8 12.8 26.5 14.9 26.5 16.8C26.5 19.1 22.7 22.6 17.5 25.1L21.9 10.6Z"
            fill="#07111F"
            fill-opacity="0.72"
          />
        </svg>
      </span>
      @if (showWordmark()) {
        <span
          class="font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap"
          [class]="size() === 'lg' ? 'text-2xl' : 'text-[19px]'"
        >
          Vault<span class="text-[#10B981]">Mind</span>
        </span>
      }
    </span>
  `,
})
export class VaultmindLogo {
  readonly size = input<'sm' | 'lg'>('sm');
  readonly showWordmark = input<boolean>(true);
}
