import {isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {
  SolanaProviderId,
  WalletConnectionState,
  WalletProviderInfo,
} from '../models/treasury.models';

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: {toString(): string} | null;
  connect: () => Promise<{publicKey?: {toString(): string}}>;
  disconnect?: () => Promise<void>;
}

interface SolanaWindow extends Window {
  phantom?: {solana?: InjectedSolanaProvider};
  solana?: InjectedSolanaProvider;
  solflare?: InjectedSolanaProvider;
  backpack?: InjectedSolanaProvider;
}

@Injectable({providedIn: 'root'})
export class WalletService {
  private readonly platformId = inject(PLATFORM_ID);

  readonly isModalOpen = signal(false);

  readonly state = signal<WalletConnectionState>({
    status: 'disconnected',
    providerId: null,
    providerName: null,
    publicKey: null,
    shortAddress: null,
    solBalance: null,
    errorMessage: null,
  });

  readonly isConnected = computed(() => this.state().status === 'connected');

  readonly providers = computed<WalletProviderInfo[]>(() => {
    const win = isPlatformBrowser(this.platformId)
      ? (window as SolanaWindow)
      : null;

    const phantomInstalled = Boolean(
      win?.phantom?.solana?.isPhantom || win?.solana?.isPhantom,
    );
    const solflareInstalled = Boolean(
      win?.solflare?.isSolflare || win?.solana?.isSolflare,
    );
    const backpackInstalled = Boolean(win?.backpack);

    return [
      {
        id: 'phantom',
        name: 'Phantom',
        subtitle: phantomInstalled ? 'Detected in browser' : 'Browser extension',
        installed: phantomInstalled,
        installUrl: 'https://phantom.app/',
      },
      {
        id: 'solflare',
        name: 'Solflare',
        subtitle: solflareInstalled ? 'Detected in browser' : 'Browser extension',
        installed: solflareInstalled,
        installUrl: 'https://solflare.com/',
      },
      {
        id: 'backpack',
        name: 'Backpack',
        subtitle: backpackInstalled ? 'Detected in browser' : 'Browser extension',
        installed: backpackInstalled,
        installUrl: 'https://backpack.app/',
      },
    ];
  });

  openModal(): void {
    this.state.update((s) => ({
      ...s,
      errorMessage: null,
      status: s.status === 'error' ? 'disconnected' : s.status,
    }));
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
  }

  async connect(providerId: SolanaProviderId): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId)) return false;

    const provider = this.resolveProvider(providerId);
    const providerLabel =
      providerId === 'phantom'
        ? 'Phantom'
        : providerId === 'solflare'
          ? 'Solflare'
          : 'Backpack';

    if (!provider) {
      this.state.set({
        status: 'error',
        providerId,
        providerName: providerLabel,
        publicKey: null,
        shortAddress: null,
        solBalance: null,
        errorMessage: `${providerLabel} wallet extension was not detected in this browser. Install ${providerLabel} or continue with Demo Mode to explore VaultMind without a wallet.`,
      });
      return false;
    }

    this.state.update((s) => ({
      ...s,
      status: 'connecting',
      providerId,
      providerName: providerLabel,
      errorMessage: null,
    }));

    try {
      const response = await provider.connect();
      const pubKey =
        response?.publicKey?.toString() || provider.publicKey?.toString() || '';

      if (!pubKey) {
        throw new Error('Wallet did not return a public key.');
      }

      const shortAddress = `${pubKey.slice(0, 4)}...${pubKey.slice(-4)}`;
      const solBalance = await this.fetchSolBalance(pubKey);

      this.state.set({
        status: 'connected',
        providerId,
        providerName: providerLabel,
        publicKey: pubKey,
        shortAddress,
        solBalance,
        errorMessage: null,
      });

      this.isModalOpen.set(false);
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Connection request was rejected by wallet.';
      this.state.set({
        status: 'error',
        providerId,
        providerName: providerLabel,
        publicKey: null,
        shortAddress: null,
        solBalance: null,
        errorMessage: message,
      });
      return false;
    }
  }

  async disconnect(): Promise<void> {
    const currentId = this.state().providerId;
    if (isPlatformBrowser(this.platformId) && currentId) {
      const provider = this.resolveProvider(currentId);
      try {
        await provider?.disconnect?.();
      } catch {
        // Ignore adapter disconnect errors
      }
    }

    this.state.set({
      status: 'disconnected',
      providerId: null,
      providerName: null,
      publicKey: null,
      shortAddress: null,
      solBalance: null,
      errorMessage: null,
    });
  }

  private resolveProvider(
    providerId: SolanaProviderId,
  ): InjectedSolanaProvider | null {
    const win = window as SolanaWindow;
    if (providerId === 'phantom') {
      if (win.phantom?.solana?.isPhantom) return win.phantom.solana;
      if (win.solana?.isPhantom) return win.solana;
      return null;
    }
    if (providerId === 'solflare') {
      if (win.solflare?.isSolflare) return win.solflare;
      if (win.solana?.isSolflare) return win.solana;
      return null;
    }
    if (providerId === 'backpack') {
      return win.backpack ?? null;
    }
    return null;
  }

  private async fetchSolBalance(address: string): Promise<number> {
    try {
      const res = await fetch('/api/solana/balance', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({address}),
      });
      if (!res.ok) return 0;
      const data = (await res.json()) as {sol?: number};
      return typeof data.sol === 'number' ? Number(data.sol.toFixed(4)) : 0;
    } catch {
      return 0;
    }
  }
}
