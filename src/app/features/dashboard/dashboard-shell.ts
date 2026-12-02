import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink, RouterLinkActive, RouterOutlet} from '@angular/router';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';
import {VaultmindLogo} from '../../shared/components/vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-shell',
  imports: [MatIconModule, RouterLink, RouterLinkActive, RouterOutlet, VaultmindLogo],
  template: `
    <div class="min-h-screen bg-[#07111F] text-[#F8FAFC] flex flex-col lg:flex-row overflow-x-clip">
      <!-- Desktop Sidebar -->
      <aside
        class="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0A1525] border-r border-slate-400/12"
      >
        <div class="h-16 px-5 flex items-center justify-between border-b border-slate-400/12">
          <a routerLink="/" aria-label="VaultMind landing page">
            <app-vaultmind-logo />
          </a>
        </div>

        <nav class="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Dashboard navigation">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="bg-[#132238] text-[#10B981] border-slate-400/15"
              [routerLinkActiveOptions]="{exact: item.exact}"
              class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl border border-transparent text-sm font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0F1C2E] transition-colors"
            >
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">{{ item.icon }}</mat-icon>
              <span class="truncate">{{ item.label }}</span>
            </a>
          }
        </nav>

        <!-- Data Mode & Wallet Status Card -->
        <div class="p-4 border-t border-slate-400/12 space-y-3">
          <div class="p-3.5 rounded-2xl bg-[#0F1C2E] border border-slate-400/12 space-y-3">
            @if (wallet.isConnected()) {
              <div class="flex items-center justify-between text-[11px] font-semibold text-[#10B981]">
                <span>Connected Wallet</span>
                <span class="font-mono-tabular">{{ wallet.state().shortAddress }}</span>
              </div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-[#94A3B8]">{{ wallet.state().providerName }}</span>
                <span class="font-mono-tabular font-semibold text-[#F8FAFC]">
                  &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                </span>
              </div>
              <button
                type="button"
                (click)="wallet.openModal()"
                class="w-full py-2 rounded-xl bg-[#142338] hover:bg-[#1B2E49] text-xs font-semibold text-[#F8FAFC] transition-colors"
              >
                Manage Wallet
              </button>
            } @else {
              <div class="text-[11px] font-medium text-[#94A3B8]">
                Portfolio Source
              </div>
              <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#07111F] border border-slate-400/10">
                <button
                  type="button"
                  (click)="treasury.setMode('demo')"
                  class="py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors"
                  [class]="
                    treasury.mode() === 'demo'
                      ? 'bg-[#142338] text-[#10B981]'
                      : 'text-[#8FA3BC] hover:text-[#F8FAFC]'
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
                      ? 'bg-[#142338] text-[#10B981]'
                      : 'text-[#8FA3BC] hover:text-[#F8FAFC]'
                  "
                >
                  Wallet
                </button>
              </div>
              <button
                type="button"
                (click)="wallet.openModal()"
                class="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-xs font-bold transition-colors whitespace-nowrap"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">account_balance_wallet</mat-icon>
                <span>Connect Wallet</span>
              </button>
            }
          </div>

          <div class="flex items-center justify-between px-1 text-xs text-[#8FA3BC]">
            <a routerLink="/" class="hover:text-[#F8FAFC] transition-colors">
              Home
            </a>
            <a routerLink="/market" class="hover:text-[#F8FAFC] transition-colors">
              Live Market
            </a>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div class="flex-1 lg:pl-64 flex flex-col min-w-0">
        <!-- Top Bar -->
        <header
          class="sticky top-0 z-30 h-14 sm:h-16 px-3.5 sm:px-6 lg:px-8 bg-[#07111F]/92 backdrop-blur-md border-b border-slate-400/12 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2 min-w-0">
            <button
              type="button"
              (click)="mobileNavOpen.set(!mobileNavOpen())"
              class="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#0F1C2E] transition-colors shrink-0"
              aria-label="Toggle workspace menu"
            >
              <mat-icon class="!text-[20px] !w-[20px] !h-[20px]">
                {{ mobileNavOpen() ? 'close' : 'menu' }}
              </mat-icon>
            </button>
            <a routerLink="/" class="lg:hidden shrink-0" aria-label="VaultMind home">
              <app-vaultmind-logo />
            </a>
            <div class="hidden lg:flex items-center gap-2 text-sm text-[#94A3B8] min-w-0">
              <span class="font-semibold text-[#F8FAFC]">Treasury Workspace</span>
              <span aria-hidden="true">·</span>
              <span class="truncate">
                {{
                  treasury.mode() === 'demo'
                    ? 'Demo Workspace'
                    : 'Connected Solana Wallet'
                }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            @if (treasury.mode() === 'demo') {
              <span class="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] px-2">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">science</mat-icon>
                <span>Demo Data</span>
              </span>
            }

            <button
              type="button"
              (click)="wallet.openModal()"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 h-9 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              [class]="
                wallet.isConnected()
                  ? 'bg-[#0F1C2E] border-emerald-500/35 text-[#F8FAFC] hover:bg-[#142338]'
                  : 'bg-[#10B981] border-transparent text-[#07111F] hover:bg-[#34D399]'
              "
            >
              <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">account_balance_wallet</mat-icon>
              <span>
                {{ wallet.isConnected() ? wallet.state().shortAddress : 'Connect Wallet' }}
              </span>
            </button>
          </div>
        </header>

        <!-- Mobile & Tablet Quick Navigation Grid (All 6 tabs cleanly visible without clipping or scrollbars) -->
        <nav
          class="lg:hidden bg-[#091423] border-b border-slate-400/12 px-3.5 sm:px-6 py-2"
          aria-label="Workspace navigation"
        >
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            @for (item of navItems; track item.route) {
              <a
                [routerLink]="item.route"
                routerLinkActive="bg-[#132338] text-[#10B981] border-emerald-500/25"
                [routerLinkActiveOptions]="{exact: item.exact}"
                class="h-9 px-2 rounded-lg border border-transparent bg-[#0B1728]/70 text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap min-w-0"
              >
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] shrink-0">{{ item.icon }}</mat-icon>
                <span class="truncate">{{ item.shortLabel }}</span>
              </a>
            }
          </div>
        </nav>

        <!-- Mobile Expandable Menu (Home & Mode Controls) -->
        @if (mobileNavOpen()) {
          <div
            class="lg:hidden border-b border-slate-400/15 bg-[#0A1525] px-4 py-3 space-y-3"
          >
            @if (!wallet.isConnected()) {
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  (click)="treasury.setMode('demo'); mobileNavOpen.set(false)"
                  class="py-2 rounded-lg text-xs font-semibold border transition-colors"
                  [class]="
                    treasury.mode() === 'demo'
                      ? 'bg-[#142338] border-[#10B981]/40 text-[#10B981]'
                      : 'bg-[#07111F] border-slate-400/15 text-[#94A3B8]'
                  "
                >
                  Demo Mode
                </button>
                <button
                  type="button"
                  (click)="selectWalletMode(); mobileNavOpen.set(false)"
                  class="py-2 rounded-lg text-xs font-semibold border transition-colors"
                  [class]="
                    treasury.mode() === 'wallet'
                      ? 'bg-[#142338] border-[#10B981]/40 text-[#10B981]'
                      : 'bg-[#07111F] border-slate-400/15 text-[#94A3B8]'
                  "
                >
                  Wallet Mode
                </button>
              </div>
            }
            <div class="flex items-center justify-between pt-1 text-xs text-[#94A3B8]">
              <a
                routerLink="/"
                (click)="mobileNavOpen.set(false)"
                class="inline-flex items-center gap-1.5 py-1.5 hover:text-[#F8FAFC]"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">home</mat-icon>
                <span>Back to Home</span>
              </a>
              <a
                routerLink="/market"
                (click)="mobileNavOpen.set(false)"
                class="inline-flex items-center gap-1.5 py-1.5 hover:text-[#F8FAFC]"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">candlestick_chart</mat-icon>
                <span>Live Market</span>
              </a>
            </div>
          </div>
        }

        <!-- Sleek Status & Wallet Action Strip -->
        <div class="px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-4">
          <div class="max-w-7xl mx-auto">
            @if (treasury.mode() === 'demo') {
              <div
                class="px-3.5 py-2.5 rounded-xl bg-[#0C1829] border border-slate-400/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div class="flex items-center gap-2 text-[#94A3B8] min-w-0">
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#F59E0B] shrink-0">
                    science
                  </mat-icon>
                  <span class="leading-snug truncate">
                    <strong class="text-[#F8FAFC] font-semibold">Demo Mode</strong>
                    <span aria-hidden="true"> · </span>
                    <span class="font-mono-tabular">&#36;1,248,420.00</span> simulated
                    <span class="hidden md:inline"> · separated from live wallets</span>
                  </span>
                </div>
                <button
                  type="button"
                  (click)="wallet.openModal()"
                  class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#122034] hover:bg-[#182A44] border border-emerald-500/25 text-xs font-semibold text-[#10B981] transition-colors whitespace-nowrap shrink-0"
                >
                  <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">account_balance_wallet</mat-icon>
                  <span>Connect Live Wallet</span>
                </button>
              </div>
            } @else {
              <div
                class="p-3 sm:px-4 sm:py-2.5 rounded-xl bg-[#0C1829] border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                [class]="treasury.walletPortfolioError() ? 'border-[#F59E0B]/35' : 'border-emerald-500/25'"
              >
                <div class="flex items-center gap-2 text-[#94A3B8] min-w-0">
                  <mat-icon
                    class="!text-[16px] !w-[16px] !h-[16px] shrink-0"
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
                  <span class="leading-snug truncate">
                    @if (treasury.isLoadingWalletPortfolio()) {
                      <strong class="text-[#F8FAFC]">Syncing Portfolio</strong>
                      <span aria-hidden="true"> · </span>
                      <span class="font-mono-tabular text-[#CBD5E1]">{{ wallet.state().shortAddress }}</span>
                    } @else if (treasury.walletPortfolioError()) {
                      <strong class="text-[#F59E0B]">
                        {{ wallet.state().providerName }} · <span class="font-mono-tabular">{{ wallet.state().shortAddress }}</span>
                      </strong>
                      <span aria-hidden="true"> — </span>
                      <span>{{ treasury.walletPortfolioError() }}</span>
                    } @else {
                      <strong class="text-[#F8FAFC]">{{ wallet.state().providerName }}</strong>
                      <span aria-hidden="true"> · </span>
                      <span class="font-mono-tabular text-[#CBD5E1]">{{ wallet.state().shortAddress }}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{{ treasury.activeAssets().length }} asset(s)</span>
                    }
                  </span>
                </div>

                <div class="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                  @if (wallet.state().publicKey; as pubKey) {
                    <button
                      type="button"
                      [disabled]="treasury.isLoadingWalletPortfolio()"
                      (click)="treasury.loadWalletPortfolio(pubKey)"
                      class="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg bg-[#122034] hover:bg-[#182A44] border border-slate-400/18 text-xs font-semibold text-[#F8FAFC] transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      <mat-icon
                        class="!text-[15px] !w-[15px] !h-[15px] text-[#10B981]"
                        [class.animate-spin]="treasury.isLoadingWalletPortfolio()"
                      >
                        refresh
                      </mat-icon>
                      <span>{{ treasury.isLoadingWalletPortfolio() ? 'Reloading...' : 'Reload On-Chain' }}</span>
                    </button>
                  }
                  <button
                    type="button"
                    (click)="disconnectWallet()"
                    class="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg bg-[#122034] hover:bg-[#1F1B2C] border border-slate-400/18 hover:border-[#F87171]/40 text-xs font-semibold text-[#CBD5E1] hover:text-[#F87171] transition-colors whitespace-nowrap"
                  >
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">link_off</mat-icon>
                    <span>Disconnect</span>
                  </button>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Active Route Content -->
        <main class="flex-1 px-3.5 py-4 sm:p-6 lg:p-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class DashboardShell {
  readonly treasury = inject(TreasuryService);
  readonly wallet = inject(WalletService);

  readonly mobileNavOpen = signal(false);

  readonly navItems = [
    {route: '/dashboard', label: 'Overview', shortLabel: 'Overview', icon: 'dashboard', exact: true},
    {route: '/dashboard/analytics', label: 'Analytics', shortLabel: 'Analytics', icon: 'bar_chart', exact: false},
    {route: '/dashboard/market', label: 'Market (500+)', shortLabel: 'Market', icon: 'candlestick_chart', exact: false},
    {route: '/dashboard/assistant', label: 'AI Copilot', shortLabel: 'Copilot', icon: 'smart_toy', exact: false},
    {route: '/dashboard/simulator', label: 'Scenario Simulator', shortLabel: 'Simulator', icon: 'tune', exact: false},
    {route: '/dashboard/policies', label: 'Policies & Alerts', shortLabel: 'Policies', icon: 'shield', exact: false},
  ];

  selectWalletMode(): void {
    if (this.wallet.isConnected()) {
      this.treasury.setMode('wallet');
    } else {
      this.wallet.openModal();
    }
  }

  async disconnectWallet(): Promise<void> {
    await this.wallet.disconnect();
    this.treasury.clearWalletPortfolio();
    this.treasury.setMode('demo');
  }
}
