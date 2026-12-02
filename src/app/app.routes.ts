import {Routes} from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/landing/landing').then((m) => m.Landing),
  },
  {
    path: 'demo',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'market',
    loadComponent: () =>
      import('./features/market/public-market').then((m) => m.PublicMarket),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard-shell').then((m) => m.DashboardShell),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/overview').then((m) => m.DashboardOverview),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./features/dashboard/analytics').then((m) => m.DashboardAnalytics),
      },
      {
        path: 'market',
        loadComponent: () =>
          import('./features/dashboard/market').then((m) => m.DashboardMarket),
      },
      {
        path: 'assistant',
        loadComponent: () =>
          import('./features/dashboard/assistant').then((m) => m.DashboardAssistant),
      },
      {
        path: 'simulator',
        loadComponent: () =>
          import('./features/dashboard/simulator').then((m) => m.DashboardSimulator),
      },
      {
        path: 'policies',
        loadComponent: () =>
          import('./features/dashboard/policies').then((m) => m.DashboardPolicies),
      },
    ],
  },
  {
    path: 'auth/sign-in',
    loadComponent: () =>
      import('./features/auth/sign-in').then((m) => m.SignIn),
  },
  {
    path: 'auth/sign-up',
    loadComponent: () =>
      import('./features/auth/sign-up').then((m) => m.SignUp),
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'privacy',
    data: {section: 'privacy'},
    loadComponent: () =>
      import('./features/legal/legal').then((m) => m.LegalPage),
  },
  {
    path: 'terms',
    data: {section: 'terms'},
    loadComponent: () =>
      import('./features/legal/legal').then((m) => m.LegalPage),
  },
  {
    path: 'wallet-callback/:provider',
    loadComponent: () =>
      import('./features/wallet/wallet-callback').then((m) => m.WalletCallback),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
