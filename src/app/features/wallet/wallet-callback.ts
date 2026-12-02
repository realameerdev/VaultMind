import {isPlatformBrowser} from '@angular/common';
import {ChangeDetectionStrategy, Component, OnInit, PLATFORM_ID, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-wallet-callback',
  imports: [MatIconModule],
  template: `
    <div class="min-h-screen bg-[#07111F] text-[#F8FAFC] flex items-center justify-center p-6">
      <div
        class="w-full max-w-md rounded-[20px] bg-[#101D30] border border-slate-400/20 p-7 text-center space-y-4"
      >
        <div
          class="w-12 h-12 rounded-2xl bg-[#142238] border border-emerald-500/30 flex items-center justify-center mx-auto text-[#10B981]"
        >
          <mat-icon class="animate-spin">sync</mat-icon>
        </div>
        <div class="space-y-1">
          <h1 class="text-lg font-bold text-[#F8FAFC]">Completing Wallet Authorization</h1>
          <p class="text-xs text-[#94A3B8]">
            Verifying encrypted session handshake and redirecting to your VaultMind treasury...
          </p>
        </div>
      </div>
    </div>
  `,
})
export class WalletCallback implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly wallet = inject(WalletService);
  private readonly treasury = inject(TreasuryService);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const provider = this.route.snapshot.paramMap.get('provider') ?? undefined;
    this.wallet.processCurrentCallbackUrl(provider);

    if (this.wallet.isConnected()) {
      this.treasury.setMode('wallet');
      const pubKey = this.wallet.state().publicKey;
      if (pubKey) {
        void this.treasury.loadWalletPortfolio(pubKey);
      }
      this.wallet.closeModal();
      void this.router.navigateByUrl('/dashboard', {replaceUrl: true});
      return;
    }

    // If callback resulted in rejection/missing payload/error, go to dashboard with modal open so user sees the error notice
    void this.router.navigateByUrl('/dashboard', {replaceUrl: true});
  }
}
