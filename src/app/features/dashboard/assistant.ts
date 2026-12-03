import {isPlatformBrowser} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {SIMULATED_ASSISTANT_PROMPTS} from '../../core/data/demo-treasury.data';
import {ChatMessage} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';
import {WalletService} from '../../core/services/wallet';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-assistant',
  imports: [MatIconModule, ReactiveFormsModule],
  template: `
    <div class="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            AI Treasury Copilot
          </h1>
          <p class="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Ask multi-turn questions grounded in your live workspace state, holdings, policies, and alerts.
          </p>
        </div>

        @if (!wallet.isConnected()) {
          <div class="grid grid-cols-2 sm:inline-flex items-center w-full sm:w-auto p-1 rounded-xl bg-[#091423] border border-slate-400/14 shrink-0">
            <button
              type="button"
              (click)="engineMode.set('simulated')"
              class="px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors text-center whitespace-nowrap"
              [class]="
                engineMode() === 'simulated'
                  ? 'bg-[#142338] text-[#10B981]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              "
            >
              Demo AI
            </button>
            <button
              type="button"
              (click)="engineMode.set('live')"
              class="px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-colors text-center whitespace-nowrap"
              [class]="
                engineMode() === 'live'
                  ? 'bg-[#142338] text-[#10B981]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              "
            >
              Live AI
            </button>
          </div>
        }
      </div>

      <div class="rounded-2xl bg-[#0F1C2E] border border-slate-400/14 overflow-hidden flex flex-col">
        <!-- Context Header -->
        <div class="px-4 sm:px-6 py-3.5 bg-[#0A1525] border-b border-slate-400/12 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <span class="w-9 h-9 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center text-[#10B981] shrink-0">
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">smart_toy</mat-icon>
            </span>
            <div class="min-w-0">
              <div class="text-sm font-semibold text-[#F8FAFC]">
                {{ engineMode() === 'live' ? 'Live Treasury Copilot' : 'Demo Treasury Copilot' }}
              </div>
              <div class="text-xs text-[#94A3B8] font-mono-tabular truncate">
                Portfolio: &#36;{{ treasury.totalValueUsd().toLocaleString('en-US', {maximumFractionDigits: 2}) }} · {{ treasury.activeAssets().length }} asset(s) · {{ treasury.policies().length }} policies · {{ treasury.alerts().length }} alerts
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="clearChat()"
            class="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] rounded-xl bg-[#142338] hover:bg-[#1B2E49] border border-slate-400/15 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors shrink-0 whitespace-nowrap"
          >
            <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">delete_sweep</mat-icon>
            <span>Clear chat</span>
          </button>
        </div>

        <!-- Suggested Prompts -->
        <div class="px-4 sm:px-6 py-3 bg-[#0A1525]/60 border-b border-slate-400/10">
          <div class="flex flex-wrap gap-2">
            @for (item of activePrompts(); track item.prompt) {
              <button
                type="button"
                [disabled]="isGenerating()"
                (click)="sendPrompt(item.prompt)"
                class="px-3 py-2 rounded-xl bg-[#142338] hover:bg-[#1B2E49] border border-slate-400/15 hover:border-[#10B981]/40 text-xs font-medium text-[#F8FAFC] transition-colors disabled:opacity-50 text-left"
              >
                {{ item.prompt }}
              </button>
            }
          </div>
        </div>

        <!-- Messages -->
        <div
          #chatContainer
          class="p-4 sm:p-6 space-y-4 min-h-[240px] sm:min-h-[320px] max-h-[52dvh] sm:max-h-[460px] overflow-y-auto bg-[#07111F]/40 scroll-smooth"
        >
          @for (msg of messages(); track msg.id) {
            <div class="flex" [class]="msg.role === 'user' ? 'justify-end' : 'justify-start'">
              <div
                class="max-w-[92%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed"
                [class]="
                  msg.role === 'user'
                    ? 'bg-[#10B981] text-[#07111F] font-medium'
                    : 'bg-[#142338] border border-slate-400/15 text-[#F8FAFC]'
                "
              >
                <p class="whitespace-pre-line">{{ msg.content }}</p>

                @if (msg.highlights && msg.highlights.length > 0) {
                  <div class="mt-3 pt-3 border-t border-slate-400/15 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    @for (hl of msg.highlights; track hl.label) {
                      <div class="px-3 py-2 rounded-xl bg-[#091423] border border-slate-400/10">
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
                  [class]="msg.role === 'user' ? 'text-[#07111F]/75' : 'text-[#8FA3BC]'"
                >
                  <span>{{ msg.sourceLabel || (msg.role === 'user' ? 'You' : 'VaultMind') }}</span>
                  <span>{{ msg.timestamp }}</span>
                </div>
              </div>
            </div>
          }

          @if (isGenerating()) {
            <div class="flex justify-start">
              <div class="rounded-2xl px-4 py-3 bg-[#142338] border border-slate-400/15 text-xs text-[#94A3B8] inline-flex items-center gap-2">
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px] animate-spin text-[#10B981]">
                  autorenew
                </mat-icon>
                <span>
                  {{ engineMode() === 'live' ? 'Analyzing live workspace context...' : 'Analyzing demo portfolio...' }}
                </span>
              </div>
            </div>
          }

          @if (apiError()) {
            <div class="p-3.5 rounded-2xl bg-[#142338] border border-[#F59E0B]/40 text-xs text-[#F8FAFC] flex items-start gap-2.5">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#F59E0B] shrink-0">warning</mat-icon>
              <div class="space-y-1">
                <div class="font-semibold text-[#F59E0B]">Live AI Notice</div>
                <p class="text-[#94A3B8]">{{ apiError() }}</p>
              </div>
            </div>
          }
        </div>

        <!-- Input Form -->
        <form
          [formGroup]="chatForm"
          (ngSubmit)="onSubmit()"
          class="p-3.5 sm:px-6 sm:py-4 bg-[#0A1525] border-t border-slate-400/12 flex items-center gap-2.5 sm:gap-3"
        >
          <input
            type="text"
            formControlName="prompt"
            placeholder="Ask a question or follow up on exposure, policies, alerts, or stress tests..."
            aria-label="Ask AI Treasury Copilot"
            class="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl bg-[#0F1C2E] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-xs sm:text-sm text-[#F8FAFC] placeholder-[#8FA3BC]"
          />
          <button
            type="submit"
            [disabled]="isGenerating() || chatForm.invalid"
            class="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-xl bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#07111F] text-xs sm:text-sm font-semibold transition-colors shrink-0 whitespace-nowrap"
          >
            <span>Send</span>
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">send</mat-icon>
          </button>
        </form>
      </div>

      <p class="text-xs text-[#8FA3BC]">
        Informational notice: AI responses analyze portfolio metrics for treasury visibility only and are not financial or investment advice.
      </p>
    </div>
  `,
})
export class DashboardAssistant {
  private readonly platformId = inject(PLATFORM_ID);
  readonly treasury = inject(TreasuryService);
  readonly wallet = inject(WalletService);
  readonly chatContainer = viewChild<ElementRef<HTMLElement>>('chatContainer');

  private readonly walletPrompts = [
    {prompt: 'Summarize my connected wallet balance and exposure'},
    {prompt: 'What is my stablecoin reserve share?'},
    {prompt: 'Highlight any concentration risks in my holdings'},
    {prompt: 'How would a 20% market drop affect my wallet?'},
  ];

  readonly activePrompts = computed(() =>
    this.treasury.mode() === 'wallet' || this.wallet.isConnected()
      ? this.walletPrompts
      : SIMULATED_ASSISTANT_PROMPTS,
  );

  readonly engineMode = signal<'simulated' | 'live'>('live');
  readonly isGenerating = signal(false);
  readonly apiError = signal<string | null>(null);

  readonly chatForm = new FormGroup({
    prompt: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
  });

  readonly messages = signal<ChatMessage[]>([this.welcomeMsg()]);
  private lastMode: string | null = null;

  constructor() {
    effect(() => {
      const m = this.treasury.mode();
      const connected = this.wallet.isConnected();
      const pubKey = this.wallet.state().publicKey ?? '';
      const key = `${m}:${connected}:${pubKey}`;
      if (this.lastMode !== key) {
        this.lastMode = key;
        if (m === 'wallet' || connected) {
          this.engineMode.set('live');
        }
        this.apiError.set(null);
        this.messages.set([this.welcomeMsg()]);
      }
    });

    effect(() => {
      this.messages();
      this.isGenerating();
      this.apiError();
      this.scrollToBottom();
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
    this.apiError.set(null);

    const priorHistory = this.messages();
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: text,
      timestamp: 'Just now',
    };
    this.messages.update((list) => [...list, userMsg]);
    this.isGenerating.set(true);

    if (this.engineMode() === 'live' || this.wallet.isConnected()) {
      try {
        const res = await this.treasury.askLiveGeminiAssistant(text, priorHistory);
        if (res.ok) {
          this.messages.update((list) => [...list, res.message]);
        } else {
          const fallback = this.treasury.generateSimulatedAssistantReply(text);
          this.messages.update((list) => [
            ...list,
            {
              ...fallback,
              sourceLabel: 'Workspace Summary Fallback',
            },
          ]);
          this.apiError.set(res.error);
        }
      } finally {
        this.isGenerating.set(false);
      }
      return;
    }

    setTimeout(() => {
      const reply = this.treasury.generateSimulatedAssistantReply(text);
      this.messages.update((list) => [...list, reply]);
      this.isGenerating.set(false);
    }, 300);
  }

  clearChat(): void {
    this.apiError.set(null);
    this.messages.set([this.welcomeMsg()]);
  }

  private scrollToBottom(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const container = this.chatContainer()?.nativeElement;
    if (!container) return;
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  }

  private welcomeMsg(): ChatMessage {
    const isWallet = this.treasury.mode() === 'wallet' || this.wallet.isConnected();
    return {
      id: 'copilot-welcome',
      role: 'assistant',
      content: isWallet
        ? 'Connected to your live Solana wallet context. Ask any question or follow-up about your real holdings, valuation, policies, or risk exposure.'
        : 'Ready to analyze your active VaultMind workspace. Choose a prompt above or ask multi-turn questions about allocations, policies, alerts, or stress scenarios.',
      timestamp: 'Ready',
      sourceLabel: isWallet ? 'Connected Wallet' : 'Workspace Copilot',
    };
  }
}
