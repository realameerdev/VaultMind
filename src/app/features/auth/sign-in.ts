import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {AuthService} from '../../core/services/auth';
import {VaultmindLogo} from '../../shared/components/vaultmind-logo';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sign-in',
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, VaultmindLogo],
  template: `
    <div class="min-h-screen bg-[#07111F] vm-grid-surface flex flex-col justify-center px-4 py-12">
      <div class="w-full max-w-md mx-auto space-y-6">
        <div class="text-center space-y-2">
          <a routerLink="/" class="inline-flex justify-center">
            <app-vaultmind-logo size="lg" />
          </a>
          <h1 class="text-2xl font-bold text-[#F8FAFC] pt-2">Sign in to VaultMind</h1>
          <p class="text-sm text-[#94A3B8]">
            Access saved treasury policies or explore the public demo workspace.
          </p>
        </div>

        <div class="p-6 sm:p-8 rounded-[22px] bg-[#101D30] border border-slate-400/20 space-y-5">
          @if (!auth.isFirebaseConfigured()) {
            <div class="p-3.5 rounded-xl bg-[#0B1728] border border-slate-400/15 text-xs text-[#94A3B8] flex items-start gap-2.5">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#10B981] shrink-0 mt-0.5">
                info
              </mat-icon>
              <span>
                Firebase Authentication UI is ready. Project credentials are not yet configured in this environment; you can explore the full platform in Public Demo Mode without signing up.
              </span>
            </div>
          }

          <button
            type="button"
            [disabled]="auth.isLoading()"
            (click)="onGoogleSignIn()"
            class="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-sm font-semibold text-[#F8FAFC] transition-colors disabled:opacity-50"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">login</mat-icon>
            <span>Continue with Google</span>
          </button>

          <div class="flex items-center gap-3 text-xs text-[#64748B]">
            <div class="flex-1 h-px bg-slate-400/15"></div>
            <span>or sign in with email</span>
            <div class="flex-1 h-px bg-slate-400/15"></div>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
            <div>
              <label for="signin-email" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email address
              </label>
              <input
                id="signin-email"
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
              <div class="flex items-center justify-between mb-1.5">
                <label for="signin-password" class="text-xs font-medium text-[#94A3B8]">
                  Password
                </label>
                <a
                  routerLink="/auth/forgot-password"
                  class="text-xs font-medium text-[#10B981] hover:text-[#34D399]"
                >
                  Forgot password?
                </a>
              </div>
              <input
                id="signin-password"
                type="password"
                formControlName="password"
                placeholder="Enter your password"
                class="w-full px-4 py-2.5 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
              />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="text-xs text-[#F87171] mt-1">Password is required (min 6 characters).</p>
              }
            </div>

            @if (feedbackMessage()) {
              <div
                class="p-3.5 rounded-xl border text-xs leading-relaxed"
                [class]="
                  feedbackError()
                    ? 'bg-[#142238] border-[#F59E0B]/40 text-[#F8FAFC]'
                    : 'bg-[#142238] border-[#10B981]/40 text-[#10B981]'
                "
              >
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
                <span>Signing in...</span>
              } @else {
                <span>Sign In</span>
              }
            </button>
          </form>

          <div class="pt-4 border-t border-slate-400/15 space-y-3 text-center">
            <p class="text-xs text-[#94A3B8]">
              New to VaultMind?
              <a routerLink="/auth/sign-up" class="font-semibold text-[#10B981] hover:text-[#34D399]">
                Create an account
              </a>
            </p>
            <a
              routerLink="/demo"
              class="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1728] hover:bg-[#142238] border border-slate-400/15 text-xs font-semibold text-[#F8FAFC] transition-colors"
            >
              <span>Continue to Public Demo Workspace</span>
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">arrow_forward</mat-icon>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class SignIn {
  readonly auth = inject(AuthService);

  readonly feedbackMessage = signal<string | null>(null);
  readonly feedbackError = signal(false);

  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)],
    }),
  });

  async onSubmit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const {email, password} = this.form.getRawValue();
    const res = await this.auth.signInWithEmail(email, password);
    this.feedbackError.set(!res.ok);
    this.feedbackMessage.set(res.message);
  }

  async onGoogleSignIn(): Promise<void> {
    const res = await this.auth.signInWithGoogle();
    this.feedbackError.set(!res.ok);
    this.feedbackMessage.set(res.message);
  }
}
