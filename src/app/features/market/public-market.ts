import {ChangeDetectionStrategy, Component} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {Footer} from '../../shared/components/footer';
import {MarketExplorer} from '../../shared/components/market-explorer';
import {Navbar} from '../../shared/components/navbar';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-public-market',
  imports: [MatIconModule, RouterLink, Navbar, MarketExplorer, Footer],
  template: `
    <div class="min-h-screen flex flex-col bg-[#07111F] text-[#F8FAFC]">
      <app-navbar />

      <main class="flex-1 py-8 sm:py-12">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div class="flex items-center justify-between gap-4">
            <a
              routerLink="/"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_back</mat-icon>
              <span>Back to Home</span>
            </a>
            <a
              routerLink="/dashboard"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-[#34D399] transition-colors"
            >
              <span>Open Treasury Workspace</span>
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
            </a>
          </div>

          <app-market-explorer />
        </div>
      </main>

      <app-footer />
    </div>
  `,
})
export class PublicMarket {}
