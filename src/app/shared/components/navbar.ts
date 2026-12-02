import {isPlatformBrowser} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {WalletService} from '../../core/services/wallet';
import {VaultmindLogo} from './vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-navbar',
  imports: [MatIconModule, RouterLink, VaultmindLogo],
  host: {
    class: 'sticky top-0 z-40 block w-full pointer-events-none',
  },
  template: `
    <div class="w-full px-3 sm:px-6 pt-2.5">
      <header
        class="pointer-events-auto relative mx-auto overflow-hidden rounded-2xl border backdrop-blur-md transition-[max-width,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        [class]="
          isScrolled()
            ? 'max-w-[74rem] bg-[#0B1728]/92 border-emerald-500/30 shadow-[0_14px_34px_-10px_rgba(3,9,18,0.85)] vm-nav-swipe-in'
            : 'max-w-7xl bg-[#07111F]/90 border-slate-400/15 shadow-sm'
        "
      >
        <!-- Smooth horizontal swipe-in accent layer when scrolled (bar remains pinned in place) -->
        @if (isScrolled()) {
          <div
            aria-hidden="true"
            class="vm-nav-swipe-bg pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-r from-[#0B1728]/95 via-[#101D30]/92 to-[#0B1728]/95"
          ></div>
        }

        <div
          class="relative px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8"
        >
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
          class="hidden lg:flex items-center gap-6 text-sm font-medium text-[#94A3B8]"
          aria-label="Primary navigation"
        >
          @for (item of navLinks; track item.label) {
            @if (item.route) {
              <a
                [routerLink]="item.route"
                class="whitespace-nowrap shrink-0 hover:text-[#10B981] transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded"
              >
                {{ item.label }}
              </a>
            } @else {
              <button
                type="button"
                (click)="scrollToSection(item.id)"
                class="whitespace-nowrap shrink-0 hover:text-[#F8FAFC] transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded"
              >
                {{ item.label }}
              </button>
            }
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
            [routerLink]="wallet.isConnected() ? '/dashboard' : '/demo'"
            class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>{{ wallet.isConnected() ? 'Open Treasury' : 'Get Started' }}</span>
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
          <div
            class="relative lg:hidden border-t border-slate-400/15 bg-[#0B1728]/95 backdrop-blur-xl px-4 py-4 space-y-1.5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto"
          >
          @for (item of navLinks; track item.label) {
            @if (item.route) {
              <a
                [routerLink]="item.route"
                (click)="mobileMenuOpen.set(false)"
                class="block w-full text-left px-3.5 py-3 rounded-xl text-sm font-medium text-[#10B981] hover:bg-[#101D30] transition-colors"
              >
                {{ item.label }}
              </a>
            } @else {
              <button
                type="button"
                (click)="scrollToSection(item.id)"
                class="w-full text-left px-3.5 py-3 rounded-xl text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
              >
                {{ item.label }}
              </button>
            }
          }
          <div class="pt-3 mt-2 border-t border-slate-400/15 flex flex-col gap-2.5">
            <button
              type="button"
              (click)="mobileMenuOpen.set(false); wallet.openModal()"
              class="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#101D30] border border-slate-400/20 text-sm font-semibold text-[#F8FAFC] hover:bg-[#142238] transition-colors"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981]">
                account_balance_wallet
              </mat-icon>
              <span>
                {{ wallet.isConnected() ? 'Wallet: ' + wallet.state().shortAddress : 'Connect Solana Wallet' }}
              </span>
            </button>
            <a
              routerLink="/auth/sign-in"
              (click)="mobileMenuOpen.set(false)"
              class="w-full inline-flex items-center justify-center px-4 py-3 rounded-xl border border-slate-400/20 text-sm font-medium text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
            >
              Sign In
            </a>
            <a
              [routerLink]="wallet.isConnected() ? '/dashboard' : '/demo'"
              (click)="mobileMenuOpen.set(false)"
              class="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-semibold transition-colors"
            >
              <span>{{ wallet.isConnected() ? 'Open Treasury' : 'Get Started' }}</span>
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
            </a>
          </div>
        </div>
      }
      </header>
    </div>
  `,
})
export class Navbar implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  readonly wallet = inject(WalletService);
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);
  readonly isScrolled = signal(false);

  readonly navLinks: {id: string; label: string; route?: string}[] = [
    {id: 'features', label: 'Features'},
    {id: 'market', label: 'Market', route: '/market'},
    {id: 'how-it-works', label: 'How It Works'},
    {id: 'use-cases', label: 'Use Cases'},
    {id: 'security', label: 'Security'},
    {id: 'faqs', label: 'FAQs'},
  ];

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const updateScrollState = () => {
      const scrolled = window.scrollY > 24;
      if (scrolled !== this.isScrolled()) {
        this.isScrolled.set(scrolled);
      }
    };

    updateScrollState();
    window.addEventListener('scroll', updateScrollState, {passive: true});
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('scroll', updateScrollState);
    });
  }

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
