import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {AuthService} from '../../core/services/auth';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';
import {VaultmindLogo} from '../../shared/components/vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-shell',
  imports: [MatIconModule, RouterLink, RouterLinkActive, RouterOutlet, VaultmindLogo],
  template: `
    <div class="min-h-screen bg-[#07111F] text-[#F8FAFC] flex flex-col lg:flex-row">
      <!-- Desktop Sidebar -->
      <aside
        class="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B1728] border-r border-slate-400/15"
      >
        <div class="h-16 px-5 flex items-center justify-between border-b border-slate-400/15">
          <a routerLink="/" aria-label="VaultMind landing page">
            <app-vaultmind-logo />
          </a>
        </div>

        <nav class="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Dashboard navigation">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="bg-[#142238] text-[#10B981] border-slate-400/20"
              [routerLinkActiveOptions]="{exact: item.exact}"
              class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-transparent text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101D30] transition-colors"
            >
              <mat-icon class="!text-[20px] !w-[20px] !h-[20px]">{{ item.icon }}</mat-icon>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <!-- Data Mode & Wallet Status Card -->
        <div class="p-4 border-t border-slate-400/15 space-y-3">
          <div class="p-3 rounded-2xl bg-[#101D30] border border-slate-400/15 space-y-2.5">
            <div class="text-[11px] font-semibold text-[#94A3B8]">
              Portfolio Data Source
            </div>
            <div class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#07111F]">
              <button
                type="button"
                (click)="treasury.setMode('demo')"
                class="py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors"
                [class]="
                  treasury.mode() === 'demo'
                    ? 'bg-[#142238] text-[#10B981]'
                    : 'text-[#64748B] hover:text-[#F8FAFC]'
                "
              >
                Demo
              </button>
              <button
                type="button"
                (click)="selectWalletMode()"
                class="py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors"
                [class]="
                  treasury.mode() === 'wallet'
                    ? 'bg-[#142238] text-[#10B981]'
                    : 'text-[#64748B] hover:text-[#F8FAFC]'
                "
              >
                Wallet
              </button>
            </div>

            @if (wallet.isConnected()) {
              <div class="flex items-center justify-between text-xs pt-1">
                <span class="text-[#94A3B8]">{{ wallet.state().providerName }}</span>
                <span class="font-mono-tabular text-[#10B981]">
                  {{ wallet.state().shortAddress }}
                </span>
              </div>
              <button
                type="button"
                (click)="wallet.openModal()"
                class="w-full py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] text-xs font-medium text-[#F8FAFC] transition-colors"
              >
                Manage Wallet
              </button>
            } @else {
              <button
                type="button"
                (click)="wallet.openModal()"
                class="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-xs font-bold transition-colors"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">account_balance_wallet</mat-icon>
                <span>Connect Wallet</span>
              </button>
            }
          </div>

          <div class="flex items-center justify-between px-1 text-xs text-[#64748B]">
            <a routerLink="/" class="hover:text-[#F8FAFC] transition-colors">
              Back to Home
            </a>
            <a routerLink="/auth/sign-in" class="hover:text-[#F8FAFC] transition-colors">
              {{ auth.currentUser() ? 'Account' : 'Sign In' }}
            </a>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div class="flex-1 lg:pl-64 flex flex-col min-w-0">
        <!-- Top Bar -->
        <header
          class="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[#07111F]/90 backdrop-blur-md border-b border-slate-400/15 flex items-center justify-between gap-4"
        >
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              (click)="mobileNavOpen.set(!mobileNavOpen())"
              class="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#101D30]"
              aria-label="Toggle workspace menu"
            >
              <mat-icon>{{ mobileNavOpen() ? 'close' : 'menu' }}</mat-icon>
            </button>
            <div class="lg:hidden">
              <app-vaultmind-logo />
            </div>
            <div class="hidden lg:flex items-center gap-2 text-sm text-[#94A3B8]">
              <span class="font-semibold text-[#F8FAFC]">Treasury Workspace</span>
              <span aria-hidden="true">·</span>
              <span>
                {{
                  treasury.mode() === 'demo'
                    ? 'Simulated Demo Environment'
                    : 'Connected Solana Wallet'
                }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-2.5 shrink-0">
            @if (treasury.mode() === 'demo') {
              <span
                class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142238] border border-amber-500/30 text-xs font-medium text-[#F59E0B]"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">science</mat-icon>
                <span>Simulated Demo Data</span>
              </span>
            }

            <button
              type="button"
              (click)="wallet.openModal()"
              class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap"
              [class]="
                wallet.isConnected()
                  ? 'bg-[#101D30] border-emerald-500/35 text-[#F8FAFC] hover:bg-[#142238]'
                  : 'bg-[#10B981] border-transparent text-[#07111F] hover:bg-[#34D399]'
              "
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">account_balance_wallet</mat-icon>
              <span>
                {{ wallet.isConnected() ? wallet.state().shortAddress : 'Connect Wallet' }}
              </span>
            </button>
          </div>
        </header>

        <!-- Mobile Drawer -->
        @if (mobileNavOpen()) {
          <div class="lg:hidden border-b border-slate-400/15 bg-[#0B1728] p-4 space-y-2">
            @for (item of navItems; track item.route) {
              <a
                [routerLink]="item.route"
                (click)="mobileNavOpen.set(false)"
                routerLinkActive="bg-[#142238] text-[#10B981]"
                [routerLinkActiveOptions]="{exact: item.exact}"
                class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">{{ item.icon }}</mat-icon>
                <span>{{ item.label }}</span>
              </a>
            }
            <div class="pt-3 border-t border-slate-400/15 flex items-center justify-between gap-3">
              <button
                type="button"
                (click)="treasury.setMode('demo'); mobileNavOpen.set(false)"
                class="flex-1 py-2 rounded-xl text-xs font-semibold border"
                [class]="
                  treasury.mode() === 'demo'
                    ? 'bg-[#142238] border-[#10B981]/40 text-[#10B981]'
                    : 'bg-[#07111F] border-slate-400/15 text-[#94A3B8]'
                "
              >
                Demo Mode
              </button>
              <button
                type="button"
                (click)="selectWalletMode(); mobileNavOpen.set(false)"
                class="flex-1 py-2 rounded-xl text-xs font-semibold border"
                [class]="
                  treasury.mode() === 'wallet'
                    ? 'bg-[#142238] border-[#10B981]/40 text-[#10B981]'
                    : 'bg-[#07111F] border-slate-400/15 text-[#94A3B8]'
                "
              >
                Wallet Mode
              </button>
            </div>
          </div>
        }

        <!-- Honest Mode Indicator Strip -->
        <div class="px-4 sm:px-6 lg:px-8 pt-5">
          @if (treasury.mode() === 'demo') {
            <div
              class="px-4 py-3 rounded-2xl bg-[#101D30] border border-slate-400/15 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div class="flex items-center gap-2.5 text-[#94A3B8]">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#F59E0B] shrink-0">
                  info
                </mat-icon>
                <span>
                  <strong class="text-[#F8FAFC]">Demo Mode Active:</strong>
                  Portfolio balances ($1,248,420.00), charts, and policy states are simulated and separated from live wallet data.
                </span>
              </div>
              <button
                type="button"
                (click)="wallet.openModal()"
                class="font-semibold text-[#10B981] hover:text-[#34D399] transition-colors whitespace-nowrap"
              >
                Connect live wallet instead
              </button>
            </div>
          } @else {
            <div
              class="px-4 py-3 rounded-2xl bg-[#101D30] border flex flex-wrap items-center justify-between gap-3 text-xs"
              [class]="treasury.walletPortfolioError() ? 'border-[#F59E0B]/40' : 'border-emerald-500/30'"
            >
              <div class="flex items-center gap-2.5 text-[#94A3B8]">
                <mat-icon
                  class="!text-[18px] !w-[18px] !h-[18px] shrink-0"
                  [class]="
                    treasury.isLoadingWalletPortfolio()
                      ? 'animate-spin text-[#10B981]'
                      : treasury.walletPortfolioError()
                        ? 'text-[#F59E0B]'
                        : 'text-[#10B981]'
                  "
                >
                  {{
                    treasury.isLoadingWalletPortfolio()
                      ? 'autorenew'
                      : treasury.walletPortfolioError()
                        ? 'warning'
                        : 'verified_user'
                  }}
                </mat-icon>
                <span>
                  @if (treasury.isLoadingWalletPortfolio()) {
                    <strong class="text-[#F8FAFC]">Syncing On-Chain Portfolio:</strong>
                    Retrieving SOL and SPL balances via Helius RPC for
                    <span class="font-mono-tabular text-[#F8FAFC]">{{ wallet.state().shortAddress }}</span>...
                  } @else if (treasury.walletPortfolioError()) {
                    <strong class="text-[#F59E0B]">RPC Retrieval Issue:</strong>
                    {{ treasury.walletPortfolioError() }}
                  } @else {
                    <strong class="text-[#F8FAFC]">Live Wallet Mode:</strong>
                    On-chain Solana Mainnet portfolio for
                    <span class="font-mono-tabular text-[#F8FAFC]">{{ wallet.state().shortAddress }}</span>
                    ({{ treasury.activeAssets().length }} asset(s) detected).
                  }
                </span>
              </div>
              <div class="flex items-center gap-3">
                @if (wallet.state().publicKey; as pubKey) {
                  <button
                    type="button"
                    [disabled]="treasury.isLoadingWalletPortfolio()"
                    (click)="treasury.loadWalletPortfolio(pubKey)"
                    class="font-semibold text-[#10B981] hover:text-[#34D399] transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    {{ treasury.walletPortfolioError() ? 'Retry' : 'Refresh On-Chain' }}
                  </button>
                }
                <button
                  type="button"
                  (click)="treasury.setMode('demo')"
                  class="font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
                >
                  Switch to Demo Mode
                </button>
              </div>
            </div>
          }
        </div>

        <!-- Active Route Content -->
        <main class="flex-1 p-4 sm:p-6 lg:p-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class DashboardShell {
  readonly treasury = inject(TreasuryService);
  readonly wallet = inject(WalletService);
  readonly auth = inject(AuthService);

  readonly mobileNavOpen = signal(false);

  readonly navItems = [
    {route: '/dashboard', label: 'Overview', icon: 'dashboard', exact: true},
    {route: '/dashboard/analytics', label: 'Analytics', icon: 'bar_chart', exact: false},
    {route: '/dashboard/assistant', label: 'AI Copilot', icon: 'smart_toy', exact: false},
    {route: '/dashboard/simulator', label: 'Scenario Simulator', icon: 'tune', exact: false},
    {route: '/dashboard/policies', label: 'Policies & Alerts', icon: 'shield', exact: false},
  ];

  selectWalletMode(): void {
    if (this.wallet.isConnected()) {
      this.treasury.setMode('wallet');
    } else {
      this.wallet.openModal();
    }
  }
}
