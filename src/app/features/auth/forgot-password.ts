import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {AuthService} from '../../core/services/auth';
import {VaultmindLogo} from '../../shared/components/vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-forgot-password',
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, VaultmindLogo],
  template: `
    <div class="min-h-screen bg-[#07111F] vm-grid-surface flex flex-col justify-center px-4 py-12">
      <div class="w-full max-w-md mx-auto space-y-6">
        <div>
          <a
            routerLink="/"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/15 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
          >
            <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_back</mat-icon>
            <span>Back to Home</span>
          </a>
        </div>

        <div class="text-center space-y-2">
          <a routerLink="/" class="inline-flex justify-center">
            <app-vaultmind-logo size="lg" />
          </a>
          <h1 class="text-2xl font-bold text-[#F8FAFC] pt-2">Reset your password</h1>
          <p class="text-sm text-[#94A3B8]">
            Enter the email address associated with your VaultMind account.
          </p>
        </div>

        <div class="p-6 sm:p-8 rounded-[22px] bg-[#101D30] border border-slate-400/20 space-y-5">
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label for="reset-email" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email address
              </label>
              <input
                id="reset-email"
                type="email"
                formControlName="email"
                placeholder="name@company.com"
                class="w-full px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="text-xs text-[#F87171] mt-1">Enter a valid email address.</p>
              }
            </div>

            @if (feedbackMessage()) {
              <div class="p-3.5 rounded-xl bg-[#142238] border border-[#F59E0B]/40 text-xs text-[#F8FAFC] leading-relaxed">
                {{ feedbackMessage() }}
              </div>
            }

            <button
              type="submit"
              [disabled]="auth.isLoading()"
              class="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#07111F] text-sm font-bold transition-colors"
            >
              @if (auth.isLoading()) {
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] animate-spin">autorenew</mat-icon>
                <span>Sending...</span>
              } @else {
                <span>Send Reset Link</span>
              }
            </button>
          </form>

          <div class="pt-4 border-t border-slate-400/15 flex items-center justify-between text-xs">
            <a routerLink="/auth/sign-in" class="text-[#94A3B8] hover:text-[#F8FAFC]">
              Back to Sign In
            </a>
            <a routerLink="/demo" class="font-semibold text-[#10B981] hover:text-[#34D399]">
              Explore Demo
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ForgotPassword {
  readonly auth = inject(AuthService);
  readonly feedbackMessage = signal<string | null>(null);

  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  async onSubmit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const {email} = this.form.getRawValue();
    const res = await this.auth.sendPasswordReset(email);
    this.feedbackMessage.set(res.message);
  }
}
