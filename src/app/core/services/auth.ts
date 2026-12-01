import {Injectable, signal} from '@angular/core';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  provider: 'firebase-email' | 'firebase-google';
}

export interface AuthActionResult {
  ok: boolean;
  message: string;
  code?: 'FIREBASE_NOT_CONFIGURED' | 'VALIDATION_ERROR' | 'SUCCESS';
}

/**
 * Isolated Authentication Service structured for Firebase Authentication.
 * When Firebase client configuration is provisioned, initialize Firebase Auth
 * inside this service without altering page components.
 */
@Injectable({providedIn: 'root'})
export class AuthService {
  readonly isFirebaseConfigured = signal(false);
  readonly currentUser = signal<AuthUser | null>(null);
  readonly isLoading = signal(false);

  async signInWithEmail(email: string, password: string): Promise<AuthActionResult> {
    if (!email.trim() || !password.trim()) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Please provide both your email address and password.',
      };
    }

    this.isLoading.set(true);
    await this.delay(350);
    this.isLoading.set(false);

    if (!this.isFirebaseConfigured()) {
      return {
        ok: false,
        code: 'FIREBASE_NOT_CONFIGURED',
        message:
          'Firebase Authentication credentials are not configured in this environment. You can explore all features right away in Public Demo Mode.',
      };
    }

    return {ok: true, code: 'SUCCESS', message: 'Signed in successfully.'};
  }

  async signUpWithEmail(
    fullName: string,
    email: string,
    password: string,
  ): Promise<AuthActionResult> {
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Complete all fields and ensure your password is at least 8 characters.',
      };
    }

    this.isLoading.set(true);
    await this.delay(350);
    this.isLoading.set(false);

    if (!this.isFirebaseConfigured()) {
      return {
        ok: false,
        code: 'FIREBASE_NOT_CONFIGURED',
        message:
          'Firebase Authentication credentials are not configured in this environment yet. Continue to Public Demo Mode to inspect the full platform.',
      };
    }

    return {ok: true, code: 'SUCCESS', message: 'Account created.'};
  }

  async signInWithGoogle(): Promise<AuthActionResult> {
    this.isLoading.set(true);
    await this.delay(300);
    this.isLoading.set(false);

    if (!this.isFirebaseConfigured()) {
      return {
        ok: false,
        code: 'FIREBASE_NOT_CONFIGURED',
        message:
          'Google Sign-In requires Firebase Authentication project credentials. Public Demo Mode is available without creating an account.',
      };
    }

    return {ok: true, code: 'SUCCESS', message: 'Authenticated with Google.'};
  }

  async sendPasswordReset(email: string): Promise<AuthActionResult> {
    if (!email.trim()) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Enter the email address associated with your account.',
      };
    }

    this.isLoading.set(true);
    await this.delay(300);
    this.isLoading.set(false);

    if (!this.isFirebaseConfigured()) {
      return {
        ok: false,
        code: 'FIREBASE_NOT_CONFIGURED',
        message:
          'Password reset emails require Firebase Authentication configuration. No email was sent.',
      };
    }

    return {
      ok: true,
      code: 'SUCCESS',
      message: 'Password reset instructions sent.',
    };
  }

  async signOut(): Promise<void> {
    this.currentUser.set(null);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
