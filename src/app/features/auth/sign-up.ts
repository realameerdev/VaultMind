import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {AuthService} from '../../core/services/auth';
import {VaultmindLogo} from '../../shared/components/vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sign-up',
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
          <h1 class="text-2xl font-bold text-[#F8FAFC] pt-2">Create your VaultMind account</h1>
          <p class="text-sm text-[#94A3B8]">
            Separate account authentication from your non-custodial Solana wallet.
          </p>
        </div>

        <div class="p-6 sm:p-8 rounded-[22px] bg-[#101D30] border border-slate-400/20 space-y-5">
          <button
            type="button"
            [disabled]="auth.isLoading()"
            (click)="onGoogleSignUp()"
            class="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-sm font-semibold text-[#F8FAFC] transition-colors disabled:opacity-50"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">person_add</mat-icon>
            <span>Sign up with Google</span>
          </button>

          <div class="flex items-center gap-3 text-xs text-[#64748B]">
            <div class="flex-1 h-px bg-slate-400/15"></div>
            <span>or create with email</span>
            <div class="flex-1 h-px bg-slate-400/15"></div>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label for="signup-name" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Full name or organization
              </label>
              <input
                id="signup-name"
                type="text"
                formControlName="fullName"
                placeholder="Alex Rivera"
                class="w-full px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
              />
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <p class="text-xs text-[#F87171] mt-1">Name is required.</p>
              }
            </div>

            <div>
              <label for="signup-email" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                formControlName="email"
                placeholder="name@company.com"
                class="w-full px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
              />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="text-xs text-[#F87171] mt-1">Enter a valid email address.</p>
              }
            </div>

            <div>
              <label for="signup-password" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Password (min 8 characters)
              </label>
              <input
                id="signup-password"
                type="password"
                formControlName="password"
                placeholder="Create a strong password"
                class="w-full px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
              />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="text-xs text-[#F87171] mt-1">Password must be at least 8 characters.</p>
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
                <span>Creating account...</span>
              } @else {
                <span>Create Account</span>
              }
            </button>
          </form>

          <div class="pt-4 border-t border-slate-400/15 space-y-3 text-center">
            <p class="text-xs text-[#94A3B8]">
              Already have an account?
              <a routerLink="/auth/sign-in" class="font-semibold text-[#10B981] hover:text-[#34D399]">
                Sign in
              </a>
            </p>
            <a
              routerLink="/demo"
              class="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1728] hover:bg-[#142238] border border-slate-400/15 text-xs font-semibold text-[#F8FAFC] transition-colors"
            >
              <span>Explore Public Demo Without Signing Up</span>
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class SignUp {
  readonly auth = inject(AuthService);
  readonly feedbackMessage = signal<string | null>(null);

  readonly form = new FormGroup({
    fullName: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
  });

  async onSubmit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const {fullName, email, password} = this.form.getRawValue();
    const res = await this.auth.signUpWithEmail(fullName, email, password);
    this.feedbackMessage.set(res.message);
  }

  async onGoogleSignUp(): Promise<void> {
    const res = await this.auth.signInWithGoogle();
    this.feedbackMessage.set(res.message);
  }
}
