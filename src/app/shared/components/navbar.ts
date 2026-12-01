import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {WalletService} from '../../core/services/wallet';
import {VaultmindLogo} from './vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-navbar',
  imports: [MatIconModule, RouterLink, VaultmindLogo],
  template: `
    <header
      class="sticky top-0 z-40 w-full border-b border-slate-400/15 bg-[#07111F]/88 backdrop-blur-md"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <!-- Left: Brand -->
        <a
          routerLink="/"
          class="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded-lg"
          aria-label="VaultMind home"
        >
          <app-vaultmind-logo />
        </a>

        <!-- Center: Primary Navigation -->
        <nav
          class="hidden lg:flex items-center gap-7 text-sm font-medium text-[#94A3B8]"
          aria-label="Primary navigation"
        >
          @for (item of navLinks; track item.id) {
            <button
              type="button"
              (click)="scrollToSection(item.id)"
              class="whitespace-nowrap shrink-0 hover:text-[#F8FAFC] transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded"
            >
              {{ item.label }}
            </button>
          }
        </nav>

        <!-- Right: Actions -->
        <div class="hidden md:flex items-center gap-3 shrink-0">
          @if (wallet.isConnected()) {
            <button
              type="button"
              (click)="wallet.openModal()"
              class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101D30] border border-emerald-500/30 text-xs font-semibold text-[#F8FAFC] hover:bg-[#142238] transition-colors whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981]">
                account_balance_wallet
              </mat-icon>
              <span class="font-mono-tabular">{{ wallet.state().shortAddress }}</span>
            </button>
          } @else {
            <a
              routerLink="/auth/sign-in"
              class="px-3.5 py-2 text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </a>
          }
          <a
            routerLink="/demo"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>Get Started</span>
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
          </a>
        </div>

        <!-- Mobile Menu Toggle -->
        <button
          type="button"
          class="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
          [attr.aria-expanded]="mobileMenuOpen()"
          aria-label="Toggle navigation menu"
          (click)="mobileMenuOpen.set(!mobileMenuOpen())"
        >
          <mat-icon>{{ mobileMenuOpen() ? 'close' : 'menu' }}</mat-icon>
        </button>
      </div>

      <!-- Mobile Navigation Drawer -->
      @if (mobileMenuOpen()) {
        <div class="lg:hidden border-t border-slate-400/15 bg-[#0B1728] px-4 py-4 space-y-2">
          @for (item of navLinks; track item.id) {
            <button
              type="button"
              (click)="scrollToSection(item.id)"
              class="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
            >
              {{ item.label }}
            </button>
          }
          <div class="pt-3 mt-2 border-t border-slate-400/15 flex flex-col gap-2.5">
            <a
              routerLink="/auth/sign-in"
              (click)="mobileMenuOpen.set(false)"
              class="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-400/20 text-sm font-medium text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
            >
              Sign In
            </a>
            <a
              routerLink="/demo"
              (click)="mobileMenuOpen.set(false)"
              class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-semibold transition-colors"
            >
              <span>Get Started</span>
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
            </a>
          </div>
        </div>
      }
    </header>
  `,
})
export class Navbar {
  readonly wallet = inject(WalletService);
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);

  readonly navLinks = [
    {id: 'features', label: 'Features'},
    {id: 'how-it-works', label: 'How It Works'},
    {id: 'use-cases', label: 'Use Cases'},
    {id: 'security', label: 'Security'},
    {id: 'faqs', label: 'FAQs'},
  ];

  async scrollToSection(sectionId: string): Promise<void> {
    this.mobileMenuOpen.set(false);
    if (this.router.url !== '/' && !this.router.url.startsWith('/#')) {
      await this.router.navigateByUrl(`/#${sectionId}`);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
  }
}
