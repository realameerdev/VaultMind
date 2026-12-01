import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {SolanaProviderId} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-wallet-modal',
  imports: [MatIconModule],
  template: `
    @if (wallet.isModalOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030912]/80 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
      >
        <div
          class="w-full max-w-md rounded-[20px] bg-[#101D30] border border-slate-400/20 shadow-xl overflow-hidden"
        >
          <div class="flex items-center justify-between px-6 py-5 border-b border-slate-400/15">
            <div>
              <h2 id="wallet-modal-title" class="text-lg font-bold text-[#F8FAFC]">
                Connect Solana Wallet
              </h2>
              <p class="text-xs text-[#94A3B8] mt-0.5">
                Non-custodial connection. VaultMind never accesses private keys.
              </p>
            </div>
            <button
              type="button"
              (click)="wallet.closeModal()"
              class="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#142238] transition-colors"
              aria-label="Close wallet dialog"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>

          <div class="p-6 space-y-4">
            @if (wallet.isConnected()) {
              <div class="p-4 rounded-2xl bg-[#142238] border border-emerald-500/30 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-semibold text-[#10B981]">
                    Connected via {{ wallet.state().providerName }}
                  </span>
                  <span class="font-mono-tabular text-xs text-[#94A3B8]">
                    {{ wallet.state().shortAddress }}
                  </span>
                </div>
                <div class="flex items-baseline justify-between">
                  <span class="text-xs text-[#94A3B8]">Native SOL Balance</span>
                  <span class="text-base font-bold text-[#F8FAFC] font-mono-tabular">
                    {{ wallet.state().solBalance ?? 0 }} SOL
                  </span>
                </div>
                <div class="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    (click)="openWalletDashboard()"
                    class="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-semibold transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">dashboard</mat-icon>
                    Open Treasury
                  </button>
                  <button
                    type="button"
                    (click)="disconnectWallet()"
                    class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 text-sm font-medium text-[#F87171] hover:bg-[#142238] transition-colors"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            } @else {
              <div class="space-y-2.5">
                @for (provider of wallet.providers(); track provider.id) {
                  <button
                    type="button"
                    [disabled]="wallet.state().status === 'connecting'"
                    (click)="connectProvider(provider.id)"
                    class="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-[#0B1728] hover:bg-[#142238] border border-slate-400/15 hover:border-emerald-500/35 transition-all text-left disabled:opacity-60"
                  >
                    <div class="flex items-center gap-3">
                      <span
                        class="w-10 h-10 rounded-xl bg-[#142238] border border-slate-400/15 flex items-center justify-center text-[#10B981]"
                      >
                        <mat-icon>account_balance_wallet</mat-icon>
                      </span>
                      <div>
                        <div class="text-sm font-semibold text-[#F8FAFC]">
                          {{ provider.name }}
                        </div>
                        <div class="text-xs text-[#94A3B8]">
                          {{ provider.subtitle }}
                        </div>
                      </div>
                    </div>
                    <span class="text-xs font-medium text-[#10B981] inline-flex items-center gap-1">
                      @if (
                        wallet.state().status === 'connecting' &&
                        wallet.state().providerId === provider.id
                      ) {
                        Connecting...
                      } @else {
                        Connect
                        <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
                      }
                    </span>
                  </button>
                }
              </div>

              @if (wallet.state().status === 'error' && wallet.state().errorMessage) {
                <div
                  class="p-3.5 rounded-xl bg-[#142238] border border-[#F59E0B]/35 text-xs text-[#F8FAFC] space-y-2"
                >
                  <div class="flex items-start gap-2 text-[#F59E0B] font-semibold">
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">info</mat-icon>
                    <span>Wallet Extension Notice</span>
                  </div>
                  <p class="text-[#94A3B8] leading-relaxed">
                    {{ wallet.state().errorMessage }}
                  </p>
                </div>
              }
            }

            <div class="pt-3 border-t border-slate-400/15 flex items-center justify-between gap-3">
              <span class="text-xs text-[#64748B]">
                No wallet ready? Inspect the full workspace with simulated data.
              </span>
              <button
                type="button"
                (click)="enterDemoMode()"
                class="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors"
              >
                Explore Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class WalletModal {
  readonly wallet = inject(WalletService);
  private readonly treasury = inject(TreasuryService);
  private readonly router = inject(Router);

  async connectProvider(providerId: SolanaProviderId): Promise<void> {
    const ok = await this.wallet.connect(providerId);
    if (ok) {
      this.treasury.setMode('wallet');
      const pubKey = this.wallet.state().publicKey;
      if (pubKey) {
        void this.treasury.loadWalletPortfolio(pubKey);
      }
      await this.router.navigateByUrl('/dashboard');
    }
  }

  async openWalletDashboard(): Promise<void> {
    this.treasury.setMode('wallet');
    const pubKey = this.wallet.state().publicKey;
    if (pubKey && !this.treasury.walletPortfolio()) {
      void this.treasury.loadWalletPortfolio(pubKey);
    }
    this.wallet.closeModal();
    await this.router.navigateByUrl('/dashboard');
  }

  async disconnectWallet(): Promise<void> {
    await this.wallet.disconnect();
    this.treasury.clearWalletPortfolio();
    this.treasury.setMode('demo');
  }

  async enterDemoMode(): Promise<void> {
    this.treasury.setMode('demo');
    this.wallet.closeModal();
    await this.router.navigateByUrl('/demo');
  }
}
