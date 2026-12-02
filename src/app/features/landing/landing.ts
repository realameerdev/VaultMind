import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {
  DEMO_HISTORY_SERIES,
  DEMO_TIMEFRAME_DELTAS,
  DEMO_TREASURY_ASSETS,
} from '../../core/data/demo-treasury.data';
import {TimeframeKey} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';
import {AllocationDonutChart} from '../../shared/components/allocation-donut-chart';
import {Footer} from '../../shared/components/footer';
import {MarketExplorer} from '../../shared/components/market-explorer';
import {Navbar} from '../../shared/components/navbar';
import {PortfolioAreaChart} from '../../shared/components/portfolio-area-chart';
import {ScrollReveal} from '../../shared/directives/scroll-reveal';
import {AiShowcase} from './ai-showcase';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-landing',
  imports: [
    MatIconModule,
    RouterLink,
    Navbar,
    Footer,
    PortfolioAreaChart,
    AllocationDonutChart,
    AiShowcase,
    MarketExplorer,
    ScrollReveal,
  ],
  template: `
    <div class="min-h-screen flex flex-col bg-[#07111F] text-[#F8FAFC]">
      <app-navbar />

      <main class="flex-1">
        <!-- B. HERO SECTION -->
        <section class="relative overflow-hidden vm-grid-surface border-b border-slate-400/15">
          <div class="absolute inset-0 vm-ambient-emerald pointer-events-none"></div>

          <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              <!-- Left Column -->
              <div class="lg:col-span-6 space-y-6">
                <p class="text-xs font-semibold tracking-wider text-[#10B981]">
                  BUILT ON SOLANA
                </p>

                <h1
                  class="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight leading-[1.08] text-[#F8FAFC] [text-wrap:balance]"
                >
                  Your Treasury.<br />
                  Your <span class="text-[#10B981]">Intelligence.</span>
                </h1>

                <p class="text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
                  VaultMind is your AI-powered treasury agent. Track, analyze and understand your crypto portfolio with intelligent insights, smart monitoring and financial scenario analysis.
                </p>

                <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
                  @if (wallet.isConnected()) {
                    <a
                      routerLink="/dashboard"
                      class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">dashboard</mat-icon>
                      <span>Open Live Treasury</span>
                    </a>
                    <button
                      type="button"
                      (click)="wallet.openModal()"
                      class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#101D30] hover:bg-[#142238] border border-emerald-500/30 text-[#F8FAFC] text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981]">account_balance_wallet</mat-icon>
                      <span>{{ wallet.state().shortAddress }}</span>
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="wallet.openModal()"
                      class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-bold transition-colors whitespace-nowrap"
                    >
                      <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">account_balance_wallet</mat-icon>
                      <span>Connect Solana Wallet</span>
                    </button>

                    <a
                      routerLink="/demo"
                      class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-[#F8FAFC] text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Explore Demo</span>
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
                    </a>
                  }

                  <a
                    routerLink="/market"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[14px] bg-[#0B1728] hover:bg-[#142238] border border-slate-400/15 text-[#94A3B8] hover:text-[#F8FAFC] text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981]">candlestick_chart</mat-icon>
                    <span>Live Market (500+)</span>
                  </a>
                </div>

                <p class="text-xs text-[#64748B] pt-1">
                  Powered by Solana · Market intelligence by CoinGecko
                </p>
              </div>

              <!-- Right Column: Live Wallet Overview (when connected) or Demo Preview -->
              <div class="lg:col-span-6">
                <div
                  appScrollReveal
                  class="rounded-[22px] bg-[#101D30] border border-slate-400/20 shadow-lg overflow-hidden"
                >
                  <!-- Preview Top Header -->
                  <div
                    class="px-4 sm:px-5 py-3.5 bg-[#0B1728] border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span class="text-xs font-semibold text-[#F8FAFC]">
                      Treasury Overview
                    </span>
                    <span class="text-xs" [class]="wallet.isConnected() ? 'text-[#10B981] font-medium' : 'text-[#94A3B8]'">
                      {{
                        wallet.isConnected()
                          ? wallet.state().providerName + ' · ' + wallet.state().shortAddress
                          : 'Demo Preview · Simulated Data'
                      }}
                    </span>
                  </div>

                  @if (wallet.isConnected()) {
                    <div class="p-4 sm:p-6 space-y-5">
                      <div class="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <div class="text-xs text-[#94A3B8]">Connected Wallet Value</div>
                          @if (treasury.isLoadingWalletPortfolio()) {
                            <div class="h-9 w-40 rounded-lg bg-[#142238] animate-pulse mt-1"></div>
                          } @else {
                            <div class="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
                              &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                            </div>
                          }
                        </div>
                        <div class="sm:text-right">
                          <div class="text-xs text-[#94A3B8]">On-Chain Holdings</div>
                          <div class="text-sm font-semibold text-[#10B981] font-mono-tabular mt-0.5">
                            {{ treasury.activeAssets().length }} active asset(s)
                          </div>
                        </div>
                      </div>

                      <div class="pt-1">
                        <app-portfolio-area-chart [data]="treasury.historySeries()" [compact]="true" />
                      </div>

                      @if (treasury.isLoadingWalletPortfolio()) {
                        <div class="p-4 rounded-xl bg-[#0B1728] border border-slate-400/10 text-xs text-[#94A3B8]">
                          Syncing real Solana balances and SPL token valuations...
                        </div>
                      } @else if (treasury.activeAssets().length === 0) {
                        <div class="p-4 rounded-xl bg-[#0B1728] border border-slate-400/10 text-xs text-[#94A3B8] leading-relaxed">
                          This connected wallet currently has a <strong class="text-[#F8FAFC]">&#36;0.00</strong> balance with 0 active tokens. Demo data has been cleared.
                        </div>
                      } @else {
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
                          @for (asset of treasury.activeAssets().slice(0, 3); track asset.id) {
                            <div class="p-3 rounded-xl bg-[#0B1728] border border-slate-400/10 flex sm:block items-center justify-between">
                              <div class="min-w-0">
                                <div class="text-[11px] text-[#94A3B8] truncate">{{ asset.symbol }} Balance</div>
                                <div class="text-sm font-bold text-[#F8FAFC] font-mono-tabular mt-0.5 truncate">
                                  {{ asset.balance.toLocaleString('en-US', {maximumFractionDigits: 4}) }}
                                </div>
                              </div>
                              <div class="text-[11px] text-[#10B981] font-mono-tabular font-semibold shrink-0">
                                {{ asset.allocationPct.toFixed(1) }}%
                              </div>
                            </div>
                          }
                        </div>
                      }

                      <div class="p-3.5 rounded-2xl bg-[#142238] border border-slate-400/15 space-y-2.5">
                        <div class="flex items-start gap-2.5">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981] shrink-0 mt-0.5">
                            verified_user
                          </mat-icon>
                          <p class="text-xs text-[#94A3B8] leading-relaxed">
                            <span class="font-semibold text-[#F8FAFC]">Live Account Active:</span>
                            @if (!treasury.hasNonZeroAssets()) {
                              Your connected wallet shows &#36;0.00 across 0 holdings.
                            } @else {
                              Your connected wallet holds &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }} across {{ treasury.activeAssets().length }} asset(s).
                            }
                          </p>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-400/10">
                          <span class="text-[11px] text-[#64748B]">Open full treasury workspace</span>
                          <a
                            routerLink="/dashboard"
                            class="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Go to Dashboard</span>
                            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">arrow_forward</mat-icon>
                          </a>
                        </div>
                      </div>
                    </div>
                  } @else {
                    <div class="p-4 sm:p-6 space-y-5">
                      <!-- Total Value & Performance -->
                      <div class="flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <div class="text-xs text-[#94A3B8]">Total Treasury Value</div>
                          <div class="text-2xl sm:text-3xl font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
                            $1,248,420.00
                          </div>
                        </div>
                        <div class="sm:text-right">
                          <div class="text-xs text-[#94A3B8]">30D Change (Demo)</div>
                          <div class="text-sm font-semibold text-[#10B981] font-mono-tabular mt-0.5">
                            +$161,120 (+14.82%)
                          </div>
                        </div>
                      </div>

                      <!-- Mini Area Chart -->
                      <div class="pt-1">
                        <app-portfolio-area-chart [data]="heroChartData" [compact]="true" />
                      </div>

                      <!-- Asset Summary Row -->
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
                        <div class="p-3 rounded-xl bg-[#0B1728] border border-slate-400/10 flex sm:block items-center justify-between">
                          <div>
                            <div class="text-[11px] text-[#94A3B8]">SOL Balance</div>
                            <div class="text-sm font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
                              3,840 SOL
                            </div>
                          </div>
                          <div class="text-[11px] text-[#10B981] font-mono-tabular font-semibold">53.67%</div>
                        </div>

                        <div class="p-3 rounded-xl bg-[#0B1728] border border-slate-400/10 flex sm:block items-center justify-between">
                          <div>
                            <div class="text-[11px] text-[#94A3B8]">USDC Reserve</div>
                            <div class="text-sm font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
                              $312,500
                            </div>
                          </div>
                          <div class="text-[11px] text-[#38BDF8] font-mono-tabular font-semibold">25.03%</div>
                        </div>

                        <div class="p-3 rounded-xl bg-[#0B1728] border border-slate-400/10 flex sm:block items-center justify-between">
                          <div>
                            <div class="text-[11px] text-[#94A3B8]">BTC &amp; ETH</div>
                            <div class="text-sm font-bold text-[#F8FAFC] font-mono-tabular mt-0.5">
                              $265,840
                            </div>
                          </div>
                          <div class="text-[11px] text-[#F59E0B] font-mono-tabular font-semibold">21.30%</div>
                        </div>
                      </div>

                      <!-- Portfolio Allocation Bar -->
                      <div class="space-y-1.5">
                        <div class="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#94A3B8]">
                          <span>Allocation Mix</span>
                          <span class="font-mono-tabular">SOL 53.7% · USDC 25.0% · BTC/ETH 21.3%</span>
                        </div>
                        <div class="h-2 rounded-full overflow-hidden flex bg-[#0B1728]">
                          <div class="bg-[#10B981]" style="width: 53.67%"></div>
                          <div class="bg-[#38BDF8]" style="width: 25.03%"></div>
                          <div class="bg-[#F59E0B]" style="width: 14.83%"></div>
                          <div class="bg-[#818CF8]" style="width: 6.47%"></div>
                        </div>
                      </div>

                      <!-- Small AI Insight + Quick Prompt -->
                      <div class="p-3.5 rounded-2xl bg-[#142238] border border-slate-400/15 space-y-2.5">
                        <div class="flex items-start gap-2.5">
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981] shrink-0 mt-0.5">
                            insights
                          </mat-icon>
                          <p class="text-xs text-[#94A3B8] leading-relaxed">
                            <span class="font-semibold text-[#F8FAFC]">Demo Insight:</span>
                            SOL concentration (53.67%) sits 3.67% above your 50% policy threshold, while USDC liquidity comfortably covers your 20% minimum reserve.
                          </p>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-400/10">
                          <span class="text-[11px] text-[#64748B]">Ask AI Copilot in workspace</span>
                          <a
                            routerLink="/dashboard/assistant"
                            class="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981] hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Open Analyst</span>
                            <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">arrow_forward</mat-icon>
                          </a>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Editorial Index Strip inspired by Reference Image 1 -->
          <div class="relative border-t border-slate-400/15 bg-[#0B1728]/80">
            <div
              class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#94A3B8]"
            >
              <span>Solana Treasury Intelligence</span>
              <span class="text-[#64748B]">Non-Custodial · Scenario Simulation · Policy Monitoring</span>
              <span class="font-mono-tabular text-[#64748B]">01 / OVERVIEW</span>
            </div>
          </div>
        </section>

        <!-- C. FEATURE INTRODUCTION -->
        <section id="features" class="py-20 lg:py-24 bg-[#07111F]">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="max-w-2xl space-y-3 mb-12">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                Smarter tools for a stronger financial future.
              </h2>
              <p class="text-base text-[#94A3B8] leading-relaxed">
                Know what you own. Understand what is changing. Make more informed treasury decisions.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              @for (feat of features; track feat.title; let idx = $index) {
                <article
                  appScrollReveal
                  [revealDelay]="(idx % 3) * 75"
                  class="p-6 rounded-[18px] bg-[#101D30] border border-slate-400/15 hover:border-[#10B981]/35 hover:-translate-y-0.5 transition-[border-color,transform] duration-200"
                >
                  <div
                    class="w-11 h-11 rounded-xl bg-[#142238] border border-slate-400/15 flex items-center justify-center text-[#10B981] mb-5"
                  >
                    <mat-icon>{{ feat.icon }}</mat-icon>
                  </div>
                  <h3 class="text-lg font-semibold text-[#F8FAFC] mb-2">
                    {{ feat.title }}
                  </h3>
                  <p class="text-sm text-[#94A3B8] leading-relaxed">
                    {{ feat.description }}
                  </p>
                </article>
              }
            </div>
          </div>
        </section>

        <!-- D. INTERACTIVE AI SHOWCASE -->
        <section class="py-20 lg:py-24 bg-[#0B1728] border-y border-slate-400/15">
          <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="text-center max-w-2xl mx-auto space-y-3 mb-12">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                Your financial intelligence, in a conversation.
              </h2>
              <p class="text-base text-[#94A3B8]">
                Test how VaultMind answers exposure questions, simulates drawdowns, and prepares risk alerts against simulated treasury data.
              </p>
            </div>

            <app-ai-showcase />
          </div>
        </section>

        <!-- E. HOW IT WORKS -->
        <section id="how-it-works" class="py-20 lg:py-24 bg-[#07111F]">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="max-w-2xl space-y-3 mb-14">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                From connection to intelligence in minutes.
              </h2>
              <p class="text-base text-[#94A3B8]">
                Connect read-only or explore the simulated treasury workspace with full user control at every step.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              @for (step of steps; track step.num; let last = $last; let idx = $index) {
                <div
                  appScrollReveal
                  [revealDelay]="idx * 75"
                  class="relative p-6 rounded-[18px] bg-[#101D30] border border-slate-400/15"
                >
                  <div class="flex items-center justify-between mb-5">
                    <span class="font-mono-tabular text-xs font-bold text-[#10B981]">
                      Step {{ step.num }}
                    </span>
                    @if (!last) {
                      <mat-icon class="hidden lg:inline-flex !text-[18px] !w-[18px] !h-[18px] text-[#64748B]">
                        east
                      </mat-icon>
                    }
                  </div>
                  <h3 class="text-base font-semibold text-[#F8FAFC] mb-2">
                    {{ step.title }}
                  </h3>
                  <p class="text-sm text-[#94A3B8] leading-relaxed">
                    {{ step.description }}
                  </p>
                </div>
              }
            </div>
          </div>
        </section>

        <!-- F. USE CASES -->
        <section id="use-cases" class="py-20 lg:py-24 bg-[#0B1728] border-y border-slate-400/15">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="max-w-2xl space-y-3 mb-12">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                Built for the on-chain economy.
              </h2>
              <p class="text-base text-[#94A3B8]">
                Structured treasury visibility tailored to individuals, builders, DAOs, and operating teams on Solana.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              @for (uc of useCases; track uc.title; let idx = $index) {
                <div
                  appScrollReveal
                  [revealDelay]="(idx % 2) * 85"
                  class="p-6 sm:p-7 rounded-[20px] bg-[#101D30] border border-slate-400/15 flex flex-col justify-between gap-6"
                >
                  <div class="flex items-start justify-between gap-4">
                    <div class="space-y-2">
                      <div class="text-xs font-medium text-[#10B981]">{{ uc.kicker }}</div>
                      <h3 class="text-xl font-bold text-[#F8FAFC]">{{ uc.title }}</h3>
                      <p class="text-sm text-[#94A3B8] leading-relaxed">
                        {{ uc.description }}
                      </p>
                    </div>
                    <div
                      class="w-12 h-12 rounded-2xl bg-[#142238] border border-slate-400/15 flex items-center justify-center text-[#10B981] shrink-0"
                    >
                      <mat-icon>{{ uc.icon }}</mat-icon>
                    </div>
                  </div>

                  <div
                    class="pt-4 border-t border-slate-400/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-xs text-[#64748B]"
                  >
                    <span class="leading-relaxed text-[#94A3B8]">{{ uc.focus }}</span>
                    <a
                      [routerLink]="wallet.isConnected() ? '/dashboard' : '/demo'"
                      class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-emerald-500/30 hover:border-emerald-400/50 text-xs font-semibold text-[#10B981] hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{{ wallet.isConnected() ? 'Open Treasury' : 'View in Demo' }}</span>
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
                    </a>
                  </div>
                </div>
              }
            </div>
          </div>
        </section>

        <!-- G. PORTFOLIO ANALYTICS PREVIEW -->
        <section class="py-20 lg:py-24 bg-[#07111F]">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div class="space-y-2 max-w-2xl">
                <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                  Portfolio intelligence, quantified.
                </h2>
                <p class="text-base text-[#94A3B8]">
                  {{
                    wallet.isConnected()
                      ? 'Live allocation weights, valuation, and asset-level metrics from your connected Solana wallet.'
                      : 'Inspect allocation weights, historical performance, and asset-level metrics. All figures below represent simulated demo values.'
                  }}
                </p>
              </div>
              <span class="text-xs font-medium" [class]="wallet.isConnected() ? 'text-[#10B981]' : 'text-[#94A3B8]'">
                {{ wallet.isConnected() ? 'Connected Wallet · Live Solana Mainnet' : 'Demo Values · Simulated Portfolio' }}
              </span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <!-- Historical Performance Chart -->
              <div
                appScrollReveal
                class="lg:col-span-7 p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-5"
              >
                <div class="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div class="text-xs text-[#94A3B8]">
                      {{ wallet.isConnected() ? 'Live Wallet Valuation' : 'Historical Performance (Demo)' }}
                    </div>
                    <div class="flex items-baseline gap-3 mt-1">
                      <span class="text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
                        &#36;{{
                          (wallet.isConnected() ? treasury.totalValueUsd() : 1248420).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        }}
                      </span>
                      @if (!wallet.isConnected()) {
                        <span class="text-xs font-semibold text-[#10B981] font-mono-tabular">
                          +{{ previewDelta().pct.toFixed(2) }}% ({{ previewTimeframe() }})
                        </span>
                      }
                    </div>
                  </div>

                  @if (!wallet.isConnected()) {
                    <div class="inline-flex items-center p-1 rounded-xl bg-[#0B1728] border border-slate-400/15">
                      @for (tf of timeframes; track tf) {
                        <button
                          type="button"
                          (click)="previewTimeframe.set(tf)"
                          class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
                          [class]="
                            previewTimeframe() === tf
                              ? 'bg-[#142238] text-[#10B981]'
                              : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                          "
                        >
                          {{ tf }}
                        </button>
                      }
                    </div>
                  }
                </div>

                <app-portfolio-area-chart [data]="wallet.isConnected() ? treasury.historySeries() : previewChartData()" />
              </div>

              <!-- Distribution Donut & Insight -->
              <div class="lg:col-span-5 flex flex-col gap-6">
                <div
                  appScrollReveal
                  [revealDelay]="80"
                  class="p-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4 flex-1"
                >
                  <div class="flex items-center justify-between">
                    <h3 class="text-base font-semibold text-[#F8FAFC]">Asset Distribution</h3>
                    <span class="text-xs text-[#64748B]">
                      {{ wallet.isConnected() ? 'Live Allocation' : 'Demo Allocation' }}
                    </span>
                  </div>
                  <app-allocation-donut-chart [assets]="activePreviewAssets()" />
                </div>

                <div
                  appScrollReveal
                  [revealDelay]="140"
                  class="p-5 rounded-[20px] bg-[#142238] border border-slate-400/15 space-y-2"
                >
                  <div class="flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">analytics</mat-icon>
                    <span>{{ wallet.isConnected() ? 'Connected Wallet Summary' : 'AI Portfolio Insight (Simulated)' }}</span>
                  </div>
                  @if (wallet.isConnected()) {
                    <p class="text-sm text-[#94A3B8] leading-relaxed">
                      @if (!treasury.hasNonZeroAssets()) {
                        Your connected Solana wallet currently holds &#36;0.00 across 0 active token balances.
                      } @else {
                        Your connected Solana wallet holds &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }} across {{ treasury.activeAssets().length }} active asset(s), with {{ treasury.stablecoinReservePct().toFixed(2) }}% in stablecoins.
                      }
                    </p>
                  } @else {
                    <p class="text-sm text-[#94A3B8] leading-relaxed">
                      Liquidity coverage is healthy at 25.03% USDC ($312,500). Primary risk stems from SOL weighting at 53.67%; consider monitoring volatility alerts if SOL exceeds 55%.
                    </p>
                  }
                </div>
              </div>
            </div>

            <!-- Asset Breakdown Table (Desktop) & Cards (Mobile) -->
            <div
              appScrollReveal
              [revealDelay]="60"
              class="mt-6 rounded-[20px] bg-[#101D30] border border-slate-400/15 overflow-hidden"
            >
              <div class="px-5 sm:px-6 py-4 border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-sm font-semibold text-[#F8FAFC]">
                  {{ wallet.isConnected() ? 'Connected Wallet Asset Breakdown' : 'Demo Asset Breakdown' }}
                </h3>
                <a
                  routerLink="/dashboard/analytics"
                  class="text-xs font-semibold text-[#10B981] hover:text-[#34D399] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Full Analytics</span>
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">arrow_forward</mat-icon>
                </a>
              </div>

              <!-- Mobile Breakdown Cards -->
              <div class="md:hidden divide-y divide-slate-400/10">
                @if (activePreviewAssets().length === 0) {
                  <div class="p-6 text-center text-xs text-[#94A3B8]">
                    No active SOL or SPL token balances detected in this connected wallet (&#36;0.00).
                  </div>
                } @else {
                  @for (asset of activePreviewAssets(); track asset.id) {
                    <div class="p-4 space-y-2.5">
                      <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-2.5">
                          <span
                            class="w-2.5 h-2.5 rounded-sm shrink-0"
                            [style.background-color]="asset.color"
                          ></span>
                          <div>
                            <div class="text-sm font-semibold text-[#F8FAFC]">{{ asset.symbol }}</div>
                            <div class="text-xs text-[#64748B]">{{ asset.name }}</div>
                          </div>
                        </div>
                        <div class="text-right font-mono-tabular">
                          <div class="text-sm font-semibold text-[#F8FAFC]">
                            &#36;{{ (asset.valueUsd ?? 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                          </div>
                          <div
                            class="text-xs font-medium"
                            [class]="(asset.change24hPct ?? 0) >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'"
                          >
                            {{ (asset.change24hPct ?? 0) >= 0 ? '+' : '' }}{{ (asset.change24hPct ?? 0).toFixed(2) }}%
                          </div>
                        </div>
                      </div>

                      <div class="grid grid-cols-3 gap-2 text-[11px] font-mono-tabular bg-[#0B1728] rounded-xl p-2.5">
                        <div>
                          <span class="text-[#64748B] block font-sans">Balance</span>
                          <span class="text-[#F8FAFC]">{{ asset.balance.toLocaleString('en-US') }}</span>
                        </div>
                        <div>
                          <span class="text-[#64748B] block font-sans">Price</span>
                          <span class="text-[#94A3B8]">
                            &#36;{{ (asset.priceUsd ?? 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                          </span>
                        </div>
                        <div class="text-right">
                          <span class="text-[#64748B] block font-sans">Allocation</span>
                          <span class="text-[#F8FAFC]">{{ asset.allocationPct.toFixed(2) }}%</span>
                        </div>
                      </div>
                    </div>
                  }
                }
              </div>

              <!-- Desktop Breakdown Table -->
              <div class="hidden md:block overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-slate-400/10 text-xs text-[#64748B]">
                      <th class="py-3 px-6 font-medium">Asset</th>
                      <th class="py-3 px-6 font-medium text-right">Balance</th>
                      <th class="py-3 px-6 font-medium text-right">Reference Price</th>
                      <th class="py-3 px-6 font-medium text-right">24h Change</th>
                      <th class="py-3 px-6 font-medium text-right">Allocation</th>
                      <th class="py-3 px-6 font-medium text-right">
                        {{ wallet.isConnected() ? 'Value (USD)' : 'Value (Demo)' }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-400/10 text-sm">
                    @if (activePreviewAssets().length === 0) {
                      <tr>
                        <td colspan="6" class="py-8 px-6 text-center text-xs text-[#94A3B8]">
                          No active SOL or SPL token balances detected in this connected wallet (&#36;0.00).
                        </td>
                      </tr>
                    } @else {
                      @for (asset of activePreviewAssets(); track asset.id) {
                        <tr class="hover:bg-[#142238]/60 transition-colors">
                          <td class="py-3.5 px-6">
                            <div class="flex items-center gap-3">
                              <span
                                class="w-2.5 h-2.5 rounded-sm shrink-0"
                                [style.background-color]="asset.color"
                              ></span>
                              <div>
                                <div class="font-semibold text-[#F8FAFC]">{{ asset.symbol }}</div>
                                <div class="text-xs text-[#64748B]">{{ asset.name }}</div>
                              </div>
                            </div>
                          </td>
                          <td class="py-3.5 px-6 text-right font-mono-tabular text-[#F8FAFC]">
                            {{ asset.balance.toLocaleString('en-US') }}
                          </td>
                          <td class="py-3.5 px-6 text-right font-mono-tabular text-[#94A3B8]">
                            &#36;{{ (asset.priceUsd ?? 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                          </td>
                          <td
                            class="py-3.5 px-6 text-right font-mono-tabular font-medium"
                            [class]="(asset.change24hPct ?? 0) >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'"
                          >
                            {{ (asset.change24hPct ?? 0) >= 0 ? '+' : '' }}{{ (asset.change24hPct ?? 0).toFixed(2) }}%
                          </td>
                          <td class="py-3.5 px-6 text-right font-mono-tabular text-[#94A3B8]">
                            {{ asset.allocationPct.toFixed(2) }}%
                          </td>
                          <td class="py-3.5 px-6 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                            &#36;{{ (asset.valueUsd ?? 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}
                          </td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <!-- G2. LIVE COINGECKO CRYPTOCURRENCY MARKET (500+ COINS) -->
        <section id="market" class="py-16 sm:py-20 lg:py-24 bg-[#0B1728] border-y border-slate-400/15">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <app-market-explorer />
          </div>
        </section>

        <!-- H. SECURITY SECTION -->
        <section id="security" class="py-20 lg:py-24 bg-[#0B1728] border-y border-slate-400/15">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="max-w-2xl space-y-3 mb-12">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                Your assets. Your control.
              </h2>
              <p class="text-base text-[#94A3B8] leading-relaxed">
                VaultMind is designed around transparency, user control and secure interaction with blockchain technology.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              @for (sec of securityPillars; track sec.title; let idx = $index) {
                <div
                  appScrollReveal
                  [revealDelay]="idx * 75"
                  class="p-6 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-3"
                >
                  <div
                    class="w-10 h-10 rounded-xl bg-[#142238] border border-slate-400/15 flex items-center justify-center text-[#10B981]"
                  >
                    <mat-icon>{{ sec.icon }}</mat-icon>
                  </div>
                  <h3 class="text-base font-semibold text-[#F8FAFC]">{{ sec.title }}</h3>
                  <p class="text-sm text-[#94A3B8] leading-relaxed">
                    {{ sec.description }}
                  </p>
                </div>
              }
            </div>

            <div
              appScrollReveal
              [revealDelay]="80"
              class="mt-8 p-5 rounded-2xl bg-[#101D30] border border-slate-400/15 flex items-start gap-3 text-xs text-[#94A3B8] leading-relaxed"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#F59E0B] shrink-0 mt-0.5">
                info
              </mat-icon>
              <p>
                Informational Disclosure: AI-generated financial insights, scenario projections, and risk summaries provided by VaultMind are strictly informational and do not constitute personalized financial, tax, or investment advice, nor do they guarantee future performance.
              </p>
            </div>
          </div>
        </section>

        <!-- I. CALL TO ACTION -->
        <section class="py-20 bg-[#07111F]">
          <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div
              appScrollReveal
              class="p-8 sm:p-12 rounded-[22px] bg-[#101D30] border border-slate-400/20 text-center space-y-6"
            >
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC] [text-wrap:balance]">
                Take control of your treasury.
              </h2>
              <p class="text-base text-[#94A3B8] max-w-xl mx-auto">
                See your portfolio differently. Explore smarter financial insights with VaultMind.
              </p>
              <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 pt-2">
                @if (wallet.isConnected()) {
                  <a
                    routerLink="/dashboard"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-bold transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">dashboard</mat-icon>
                    <span>Open Live Treasury</span>
                  </a>
                  <button
                    type="button"
                    (click)="wallet.openModal()"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-[#F8FAFC] text-sm font-semibold transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#10B981]">account_balance_wallet</mat-icon>
                    <span>Manage Wallet</span>
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="wallet.openModal()"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-sm font-bold transition-colors"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">account_balance_wallet</mat-icon>
                    <span>Connect Wallet</span>
                  </button>
                  <a
                    routerLink="/demo"
                    class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-[#F8FAFC] text-sm font-semibold transition-colors"
                  >
                    <span>Explore Demo</span>
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
                  </a>
                }
              </div>
            </div>
          </div>
        </section>

        <!-- J. FAQ SECTION -->
        <section id="faqs" class="py-20 lg:py-24 bg-[#0B1728] border-t border-slate-400/15">
          <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="space-y-3 mb-10">
              <h2 class="text-3xl sm:text-4xl font-bold tracking-tight text-[#F8FAFC]">
                Frequently asked questions
              </h2>
              <p class="text-base text-[#94A3B8]">
                Clear answers about non-custodial custody, market data sources, and how VaultMind works.
              </p>
            </div>

            <div class="space-y-3">
              @for (faq of faqs; track faq.q; let idx = $index) {
                <div
                  appScrollReveal
                  [revealDelay]="idx * 55"
                  class="rounded-2xl bg-[#101D30] border border-slate-400/15 overflow-hidden"
                >
                  <button
                    type="button"
                    (click)="toggleFaq(idx)"
                    [attr.aria-expanded]="openFaqIndex() === idx"
                    class="w-full px-6 py-4.5 flex items-center justify-between gap-4 text-left hover:bg-[#142238]/60 transition-colors"
                  >
                    <span class="text-sm sm:text-base font-semibold text-[#F8FAFC]">
                      {{ faq.q }}
                    </span>
                    <mat-icon class="text-[#94A3B8] shrink-0">
                      {{ openFaqIndex() === idx ? 'expand_less' : 'expand_more' }}
                    </mat-icon>
                  </button>

                  @if (openFaqIndex() === idx) {
                    <div class="px-6 pb-5 pt-1 text-sm text-[#94A3B8] leading-relaxed border-t border-slate-400/10">
                      {{ faq.a }}
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </section>
      </main>

      <app-footer />
    </div>
  `,
})
export class Landing {
  readonly wallet = inject(WalletService);
  readonly treasury = inject(TreasuryService);
  private readonly router = inject(Router);

  readonly demoAssets = DEMO_TREASURY_ASSETS;
  readonly heroChartData = DEMO_HISTORY_SERIES['30D'];
  readonly timeframes: TimeframeKey[] = ['7D', '30D', '90D', '1Y'];
  readonly previewTimeframe = signal<TimeframeKey>('30D');
  readonly openFaqIndex = signal<number | null>(0);

  activePreviewAssets() {
    return this.wallet.isConnected() ? this.treasury.activeAssets() : this.demoAssets;
  }

  previewChartData() {
    return DEMO_HISTORY_SERIES[this.previewTimeframe()];
  }

  previewDelta() {
    return DEMO_TIMEFRAME_DELTAS[this.previewTimeframe()];
  }

  toggleFaq(idx: number): void {
    this.openFaqIndex.update((curr) => (curr === idx ? null : idx));
  }

  readonly features = [
    {
      icon: 'bar_chart',
      title: 'Portfolio Intelligence',
      description:
        'Understand your holdings, asset distribution and portfolio exposure at a glance.',
    },
    {
      icon: 'shield',
      title: 'Risk Monitoring',
      description:
        'Identify concentration, volatility and portfolio changes that deserve your attention.',
    },
    {
      icon: 'show_chart',
      title: 'Market Forecasting',
      description:
        'Explore financial scenarios and understand how potential market changes may affect your portfolio.',
    },
    {
      icon: 'smart_toy',
      title: 'AI Financial Assistant',
      description:
        'Ask questions about your portfolio, market data and treasury strategy in natural language.',
    },
    {
      icon: 'tune',
      title: 'Treasury Policies',
      description:
        'Define your financial preferences, portfolio thresholds and monitoring rules.',
    },
    {
      icon: 'notifications',
      title: 'Smart Alerts',
      description:
        'Stay informed when market movements or portfolio conditions meet your predefined thresholds.',
    },
  ];

  readonly steps = [
    {
      num: '01',
      title: 'Connect Your Wallet',
      description: 'Connect your Solana wallet securely to explore your treasury.',
    },
    {
      num: '02',
      title: 'Analyze Your Treasury',
      description:
        'VaultMind organizes your portfolio and analyzes available asset and market data.',
    },
    {
      num: '03',
      title: 'Set Your Treasury Policy',
      description: 'Define monitoring preferences, thresholds and financial rules.',
    },
    {
      num: '04',
      title: 'Monitor and Act',
      description:
        'Receive insights, review suggested actions and approve transactions when you choose.',
    },
  ];

  readonly useCases = [
    {
      kicker: 'Individual Treasuries',
      title: 'Crypto Investors',
      description:
        'Understand your portfolio, monitor exposure and make informed decisions.',
      focus: 'Concentration tracking · Scenario stress-tests',
      icon: 'person',
    },
    {
      kicker: 'Startup Operations',
      title: 'Founders and Builders',
      description:
        'Understand your digital treasury and plan for operational financial needs.',
      focus: 'Stablecoin liquidity floors · Runway visibility',
      icon: 'rocket_launch',
    },
    {
      kicker: 'Collective Governance',
      title: 'DAOs and Communities',
      description:
        'Monitor treasury holdings and establish transparent financial monitoring policies.',
      focus: 'Policy thresholds · Multi-signer review readiness',
      icon: 'groups',
    },
    {
      kicker: 'Enterprise Web3',
      title: 'On-chain Businesses',
      description:
        'Track digital asset exposure, monitor treasury conditions and explore financial scenarios.',
      focus: 'Automated threshold alerts · Audit-ready summaries',
      icon: 'apartment',
    },
  ];

  readonly securityPillars = [
    {
      icon: 'lock_open',
      title: 'Non-Custodial Design',
      description:
        'Your wallet remains under your control. VaultMind does not require you to share your private keys.',
    },
    {
      icon: 'visibility',
      title: 'Transparent Actions',
      description:
        'Review proposed transaction details before authorizing blockchain actions.',
    },
    {
      icon: 'verified_user',
      title: 'User-Approved Execution',
      description:
        'Transactions require appropriate user authorization and signing.',
    },
    {
      icon: 'hub',
      title: 'Built on Solana',
      description:
        'Interact with the Solana ecosystem through wallet-based blockchain infrastructure.',
    },
  ];

  readonly faqs = [
    {
      q: 'What is VaultMind?',
      a: 'VaultMind is an AI-powered treasury intelligence platform built on Solana. It organizes digital asset holdings, tracks policy thresholds, models market scenarios, and surfaces clear analytical summaries for individuals, founders, DAOs, and on-chain teams.',
    },
    {
      q: 'How does VaultMind analyze my portfolio?',
      a: 'VaultMind combines your read-only wallet balances (or simulated demo portfolio data) with market pricing from CoinGecko and your user-defined treasury policies to compute concentration weights, liquidity reserves, and scenario drawdowns.',
    },
    {
      q: 'Is VaultMind connected to Solana?',
      a: 'Yes. VaultMind supports connecting compatible Solana browser wallets such as Phantom, Solflare, and Backpack to read your public wallet address and fetch on-chain SOL balances via Solana JSON-RPC.',
    },
    {
      q: 'Do I need to connect my wallet?',
      a: 'No. You can explore the entire VaultMind platform—including portfolio charts, scenario modeling, treasury policies, and the AI assistant—immediately in Public Demo Mode without connecting a wallet or creating an account.',
    },
    {
      q: 'Does VaultMind execute trades automatically?',
      a: 'No. VaultMind never executes autonomous trades or swaps on your behalf. Any proposed blockchain action always requires explicit review and manual signing inside your connected wallet.',
    },
    {
      q: 'Does VaultMind store my private keys?',
      a: 'Never. VaultMind is strictly non-custodial. It never requests, transmits, or stores private keys or recovery seed phrases. Wallet authentication happens exclusively through your wallet adapter.',
    },
    {
      q: 'What data does CoinGecko provide?',
      a: 'CoinGecko provides USD reference spot prices, 24-hour percentage changes, and market capitalization metrics used to value holdings and power market intelligence displays.',
    },
    {
      q: 'Is VaultMind financial advice?',
      a: 'No. All analytics, AI explanations, and scenario projections generated by VaultMind are strictly informational tools for treasury visibility and do not constitute investment advice or guaranteed financial outcomes.',
    },
  ];
}
