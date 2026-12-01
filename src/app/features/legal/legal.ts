import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Footer} from '../../shared/components/footer';
import {Navbar} from '../../shared/components/navbar';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-legal-page',
  imports: [RouterLink, Navbar, Footer],
  template: `
    <div class="min-h-screen flex flex-col bg-[#07111F] text-[#F8FAFC]">
      <app-navbar />
      <main class="flex-1 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        @if (section === 'privacy') {
          <div class="space-y-4">
            <p class="text-xs font-semibold text-[#10B981]">LEGAL · PRIVACY</p>
            <h1 class="text-3xl font-bold text-[#F8FAFC]">Privacy Policy</h1>
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              VaultMind operates on a non-custodial architecture. Connecting a Solana wallet shares only your public wallet address to retrieve read-only on-chain balances. VaultMind never requests, collects, or stores private keys or recovery phrases.
            </p>
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              Demo Mode policies and alert preferences are stored locally in your browser via localStorage. Market reference pricing requests are proxied server-side to CoinGecko without transmitting wallet addresses.
            </p>
          </div>
        } @else {
          <div class="space-y-4">
            <p class="text-xs font-semibold text-[#10B981]">LEGAL · TERMS</p>
            <h1 class="text-3xl font-bold text-[#F8FAFC]">Terms of Use</h1>
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              VaultMind provides treasury analytics, scenario simulations, and AI-assisted portfolio summaries strictly for informational purposes. Nothing within VaultMind constitutes investment, financial, tax, or legal advice, nor does VaultMind guarantee portfolio outcomes.
            </p>
            <p class="text-sm text-[#94A3B8] leading-relaxed">
              VaultMind does not execute autonomous blockchain transactions. Users remain solely responsible for reviewing and authorizing any wallet actions via their connected Solana wallet provider.
            </p>
          </div>
        }

        <div class="pt-4">
          <a
            routerLink="/"
            class="inline-flex items-center px-4 py-2 rounded-xl bg-[#101D30] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] hover:bg-[#142238]"
          >
            Return to VaultMind Home
          </a>
        </div>
      </main>
      <app-footer />
    </div>
  `,
})
export class LegalPage {
  private readonly route = inject(ActivatedRoute);
  readonly section: 'privacy' | 'terms' =
    this.route.snapshot.data['section'] === 'privacy' ? 'privacy' : 'terms';
}
