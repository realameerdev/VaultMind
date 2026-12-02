import {ChangeDetectionStrategy, Component, computed, effect, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {SIMULATED_ASSISTANT_PROMPTS} from '../../core/data/demo-treasury.data';
import {ChatMessage} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';
import {ScrollReveal} from '../../shared/directives/scroll-reveal';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-ai-showcase',
  imports: [MatIconModule, ReactiveFormsModule, ScrollReveal],
  template: `
    <div
      appScrollReveal
      class="rounded-[22px] bg-[#101D30] border border-slate-400/15 overflow-hidden shadow-lg"
    >
      <!-- Top Context Bar -->
      <div
        class="px-5 sm:px-6 py-4 bg-[#0B1728] border-b border-slate-400/15 flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3">
          <span
            class="w-9 h-9 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center text-[#10B981]"
          >
            <mat-icon class="!text-[20px] !w-[20px] !h-[20px]">smart_toy</mat-icon>
          </span>
          <div>
            <div class="text-sm font-semibold text-[#F8FAFC]">
              VaultMind Treasury Analyst
            </div>
            <div class="text-xs text-[#94A3B8]">
              @if (isWalletMode()) {
                Connected Wallet (&#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }}) · Live On-Chain Context
              } @else {
                Simulated Demo Portfolio (&#36;1,248,420.00) · Predefined Demo Responses
              }
            </div>
          </div>
        </div>

        <button
          type="button"
          (click)="clearChat()"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/15 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
        >
          <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">refresh</mat-icon>
          <span>Clear chat</span>
        </button>
      </div>

      <!-- Suggested Prompts Bar -->
      <div class="px-5 sm:px-6 py-3.5 bg-[#0B1728]/60 border-b border-slate-400/10">
        <div class="text-xs font-medium text-[#64748B] mb-2">
          Suggested questions
        </div>
        <div class="flex flex-wrap gap-2">
          @for (item of activePrompts(); track item.prompt) {
            <button
              type="button"
              [disabled]="isGenerating()"
              (click)="sendPrompt(item.prompt)"
              class="px-3 py-1.5 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/15 hover:border-[#10B981]/40 text-xs font-medium text-[#F8FAFC] transition-colors disabled:opacity-50 text-left"
            >
              {{ item.prompt }}
            </button>
          }
        </div>
      </div>

      <!-- Conversation Area -->
      <div class="p-4 sm:p-6 space-y-4 max-h-[50dvh] sm:max-h-[390px] overflow-y-auto bg-[#07111F]/40">
        @for (msg of messages(); track msg.id) {
          <div
            class="flex"
            [class]="msg.role === 'user' ? 'justify-end' : 'justify-start'"
          >
            <div
              class="max-w-[92%] sm:max-w-[78%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed"
              [class]="
                msg.role === 'user'
                  ? 'bg-[#10B981] text-[#07111F] font-medium'
                  : 'bg-[#142238] border border-slate-400/15 text-[#F8FAFC]'
              "
            >
              <p class="whitespace-pre-line">{{ msg.content }}</p>

              @if (msg.highlights && msg.highlights.length > 0) {
                <div class="mt-3 pt-3 border-t border-slate-400/15 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  @for (hl of msg.highlights; track hl.label) {
                    <div class="px-3 py-2 rounded-xl bg-[#0B1728] border border-slate-400/10">
                      <div class="text-[11px] text-[#94A3B8]">{{ hl.label }}</div>
                      <div
                        class="text-xs font-semibold font-mono-tabular mt-0.5"
                        [class]="
                          hl.tone === 'positive'
                            ? 'text-[#10B981]'
                            : hl.tone === 'warning'
                              ? 'text-[#F59E0B]'
                              : 'text-[#F8FAFC]'
                        "
                      >
                        {{ hl.value }}
                      </div>
                    </div>
                  }
                </div>
              }

              <div
                class="mt-2 flex items-center justify-between gap-4 text-[11px]"
                [class]="msg.role === 'user' ? 'text-[#07111F]/70' : 'text-[#64748B]'"
              >
                <span>{{ msg.sourceLabel || (msg.role === 'user' ? 'You' : isWalletMode() ? 'Connected Wallet' : 'Simulated Demo') }}</span>
                <span>{{ msg.timestamp }}</span>
              </div>
            </div>
          </div>
        }

        @if (isGenerating()) {
          <div class="flex justify-start">
            <div
              class="rounded-2xl px-4 py-3 bg-[#142238] border border-slate-400/15 text-xs text-[#94A3B8] inline-flex items-center gap-2"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px] animate-spin text-[#10B981]">
                autorenew
              </mat-icon>
              <span>{{ isWalletMode() ? 'Analyzing connected wallet balances...' : 'Analyzing simulated demo portfolio...' }}</span>
            </div>
          </div>
        }
      </div>

      <!-- Input Bar -->
      <form
        [formGroup]="chatForm"
        (ngSubmit)="onSubmit()"
        class="p-4 sm:px-6 bg-[#0B1728] border-t border-slate-400/15 flex items-center gap-3"
      >
        <input
          type="text"
          formControlName="prompt"
          [placeholder]="
            isWalletMode()
              ? 'Ask about your live wallet holdings, concentration, or liquidity...'
              : 'Ask about SOL exposure, scenario drawdowns, or treasury policy...'
          "
          aria-label="Ask VaultMind assistant"
          class="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-[#101D30] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
        />
        <button
          type="submit"
          [disabled]="isGenerating() || chatForm.invalid"
          class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#07111F] text-sm font-semibold transition-colors shrink-0"
        >
          <span>Send</span>
          <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">send</mat-icon>
        </button>
      </form>
    </div>
  `,
})
export class AiShowcase {
  readonly treasury = inject(TreasuryService);
  private readonly wallet = inject(WalletService);

  private readonly walletPrompts = [
    {prompt: 'Summarize my connected wallet balance and exposure'},
    {prompt: 'What is my stablecoin reserve share?'},
    {prompt: 'Highlight any concentration risks in my holdings'},
    {prompt: 'How would a 20% market drop affect my wallet?'},
  ];

  readonly isWalletMode = computed(
    () => this.treasury.mode() === 'wallet' || this.wallet.isConnected(),
  );
  readonly activePrompts = computed(() =>
    this.isWalletMode() ? this.walletPrompts : SIMULATED_ASSISTANT_PROMPTS,
  );

  readonly isGenerating = signal(false);

  readonly chatForm = new FormGroup({
    prompt: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
  });

  readonly messages = signal<ChatMessage[]>([this.createWelcomeMessage()]);
  private lastContextKey = '';

  constructor() {
    effect(() => {
      const mode = this.treasury.mode();
      const connected = this.wallet.isConnected();
      const loading = this.treasury.isLoadingWalletPortfolio();
      const total = this.treasury.totalValueUsd().toFixed(2);
      const count = this.treasury.activeAssets().length;
      const key = `${mode}:${connected}:${loading}:${total}:${count}`;

      if (key !== this.lastContextKey) {
        this.lastContextKey = key;
        this.messages.set([this.createWelcomeMessage()]);
      }
    });
  }

  onSubmit(): void {
    const raw = this.chatForm.controls.prompt.value.trim();
    if (!raw || this.isGenerating()) return;
    this.chatForm.reset({prompt: ''});
    void this.sendPrompt(raw);
  }

  async sendPrompt(text: string): Promise<void> {
    if (this.isGenerating()) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: 'Just now',
    };

    this.messages.update((list) => [...list, userMsg]);
    this.isGenerating.set(true);

    if (this.isWalletMode()) {
      const res = await this.treasury.askLiveGeminiAssistant(text);
      if (res.ok) {
        this.messages.update((list) => [...list, res.message]);
      } else {
        const fallback = this.treasury.generateSimulatedAssistantReply(text);
        this.messages.update((list) => [...list, fallback]);
      }
      this.isGenerating.set(false);
      return;
    }

    setTimeout(() => {
      const reply = this.treasury.generateSimulatedAssistantReply(text);
      this.messages.update((list) => [...list, reply]);
      this.isGenerating.set(false);
    }, 420);
  }

  clearChat(): void {
    this.messages.set([this.createWelcomeMessage()]);
  }

  private createWelcomeMessage(): ChatMessage {
    if (this.isWalletMode()) {
      if (this.treasury.isLoadingWalletPortfolio()) {
        return {
          id: 'welcome-wallet-loading',
          role: 'assistant',
          content:
            'Wallet connected. Syncing your real Solana balances and clearing demo data...',
          timestamp: 'Syncing',
          sourceLabel: 'Connected Wallet Intelligence',
          highlights: [
            {label: 'Connected Balance', value: 'Syncing...', tone: 'neutral'},
            {label: 'Holdings', value: 'Loading', tone: 'neutral'},
            {label: 'Demo State', value: 'Cleared', tone: 'positive'},
          ],
        };
      }

      const total = this.treasury.totalValueUsd();
      const top = this.treasury.topAsset();
      const stablePct = this.treasury.stablecoinReservePct();
      const formattedTotal = `$${total.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

      return {
        id: 'welcome-wallet-ready',
        role: 'assistant',
        content:
          total <= 0 || this.treasury.activeAssets().length === 0
            ? 'Your connected wallet currently has $0.00 in detected Solana or SPL token balances. Demo data has been cleared—ask a question or fund the wallet to track live analytics.'
            : `Connected to your live Solana wallet (${formattedTotal} across ${this.treasury.activeAssets().length} assets). Select a question above or ask about your real holdings.`,
        timestamp: 'Ready',
        sourceLabel: 'Connected Wallet Intelligence',
        highlights: [
          {label: 'Live Treasury', value: formattedTotal, tone: 'neutral'},
          {
            label: 'Top Exposure',
            value: top ? `${top.symbol} · ${top.allocationPct.toFixed(1)}%` : 'None',
            tone: top && top.allocationPct > 50 ? 'warning' : 'neutral',
          },
          {
            label: 'Stablecoin Liquidity',
            value: `${stablePct.toFixed(1)}%`,
            tone: 'positive',
          },
        ],
      };
    }

    return {
      id: 'welcome-1',
      role: 'assistant',
      content:
        'Welcome to the VaultMind interactive demo assistant. Select a suggested question above or type your own prompt to inspect the simulated $1,248,420.00 Solana treasury.',
      timestamp: 'Ready',
      sourceLabel: 'Simulated Demo Intelligence',
      highlights: [
        {label: 'Demo Treasury', value: '$1,248,420', tone: 'neutral'},
        {label: 'Top Exposure', value: 'SOL · 53.67%', tone: 'warning'},
        {label: 'USDC Liquidity', value: '25.03%', tone: 'positive'},
      ],
    };
  }
}
