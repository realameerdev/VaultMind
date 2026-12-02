import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {Router, RouterLink} from '@angular/router';
import {VaultmindLogo} from './vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-footer',
  imports: [RouterLink, VaultmindLogo],
  template: `
    <footer
      class="relative border-t border-slate-400/15 bg-[#07111F] vm-grid-surface overflow-hidden"
    >
      <!-- Subtle top-left emerald ambient illumination matching footer style reference -->
      <div class="absolute inset-0 vm-ambient-emerald pointer-events-none"></div>

      <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <!-- Upper Brand & Grid Lockup -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-14 border-b border-slate-400/15">
          <!-- Left: Clear-space geometric brand frame inspired by reference image 3 -->
          <div class="lg:col-span-5 space-y-6">
            <div
              class="inline-block relative p-5 border border-dashed border-slate-400/25 rounded-2xl bg-[#0B1728]/80"
            >
              <!-- Corner registration markers -->
              <span
                class="absolute -top-1.5 -left-1.5 w-3 h-3 border border-slate-400/40 bg-[#07111F]"
                aria-hidden="true"
              ></span>
              <span
                class="absolute -top-1.5 -right-1.5 w-3 h-3 border border-slate-400/40 bg-[#07111F]"
                aria-hidden="true"
              ></span>
              <span
                class="absolute -bottom-1.5 -left-1.5 w-3 h-3 border border-slate-400/40 bg-[#07111F]"
                aria-hidden="true"
              ></span>
              <span
                class="absolute -bottom-1.5 -right-1.5 w-3 h-3 border border-slate-400/40 bg-[#07111F]"
                aria-hidden="true"
              ></span>
              <app-vaultmind-logo size="lg" />
            </div>

            <p class="text-sm text-[#94A3B8] leading-relaxed max-w-md">
              VaultMind is an AI-powered treasury intelligence platform built on Solana. Track holdings, monitor financial exposure, simulate market scenarios, and define transparent treasury policies.
            </p>

            <div class="text-xs text-[#64748B] space-y-1">
              <p>Market intelligence powered by CoinGecko API.</p>
              <p>AI-generated insights are informational and do not constitute investment advice.</p>
            </div>
          </div>

          <!-- Right: Structured Navigation Columns -->
          <div class="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div>
              <h3 class="text-xs font-semibold tracking-wider text-[#F8FAFC] mb-4">
                Platform
              </h3>
              <ul class="space-y-2.5 text-sm text-[#94A3B8]">
                <li>
                  <button
                    type="button"
                    (click)="goToSection('features')"
                    class="hover:text-[#10B981] transition-colors"
                  >
                    Features
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    (click)="goToSection('how-it-works')"
                    class="hover:text-[#10B981] transition-colors"
                  >
                    How It Works
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    (click)="goToSection('security')"
                    class="hover:text-[#10B981] transition-colors"
                  >
                    Security
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    (click)="goToSection('faqs')"
                    class="hover:text-[#10B981] transition-colors"
                  >
                    FAQs
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 class="text-xs font-semibold tracking-wider text-[#F8FAFC] mb-4">
                Workspace
              </h3>
              <ul class="space-y-2.5 text-sm text-[#94A3B8]">
                <li>
                  <a routerLink="/demo" class="hover:text-[#10B981] transition-colors">
                    Explore Demo
                  </a>
                </li>
                <li>
                  <a routerLink="/market" class="hover:text-[#10B981] transition-colors">
                    Live Crypto Market (500+)
                  </a>
                </li>
                <li>
                  <a routerLink="/dashboard/simulator" class="hover:text-[#10B981] transition-colors">
                    Scenario Simulator
                  </a>
                </li>
                <li>
                  <a routerLink="/dashboard/policies" class="hover:text-[#10B981] transition-colors">
                    Treasury Policies
                  </a>
                </li>
                <li>
                  <a routerLink="/auth/sign-in" class="hover:text-[#10B981] transition-colors">
                    Sign In
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 class="text-xs font-semibold tracking-wider text-[#F8FAFC] mb-4">
                Legal &amp; Channels
              </h3>
              <ul class="space-y-2.5 text-sm text-[#94A3B8]">
                <li>
                  <a routerLink="/privacy" class="hover:text-[#10B981] transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a routerLink="/terms" class="hover:text-[#10B981] transition-colors">
                    Terms of Use
                  </a>
                </li>
                <li class="pt-1 text-xs text-[#64748B]">
                  X / Discord / GitHub (Channels pending launch)
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Bottom Minimal Strip matching reference footer layout -->
        <div
          class="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B]"
        >
          <span>Built on Solana. Powered by market intelligence.</span>
          <span>Copyright &copy; 2026 VaultMind</span>
        </div>
      </div>
    </footer>
  `,
})
export class Footer {
  private readonly router = inject(Router);

  async goToSection(sectionId: string): Promise<void> {
    if (this.router.url !== '/') {
      await this.router.navigateByUrl(`/#${sectionId}`);
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({behavior: 'smooth'});
  }
}
