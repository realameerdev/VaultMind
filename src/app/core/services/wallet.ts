import {isPlatformBrowser} from '@angular/common';
import {DestroyRef, Injectable, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {DEPRECATED_getWallets} from '@wallet-standard/app';
import type {Wallet} from '@wallet-standard/base';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import {
  SolanaProviderId,
  WalletConnectionState,
  WalletLifecycleStep,
  WalletProviderInfo,
} from '../models/treasury.models';

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: {toString(): string} | null;
  connect: (options?: {onlyIfTrusted?: boolean}) => Promise<{publicKey?: {toString(): string}} | boolean | void>;
  disconnect?: () => Promise<void>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

interface WalletStandardConnectFeature {
  connect: (input?: {silent?: boolean}) => Promise<{
    accounts: readonly {address: string; chains?: readonly string[]}[];
  }>;
}

interface WalletStandardDisconnectFeature {
  disconnect: () => Promise<void>;
}

interface SolanaWindow extends Window {
  phantom?: {solana?: InjectedSolanaProvider};
  solana?: InjectedSolanaProvider;
  solflare?: InjectedSolanaProvider;
  backpack?: InjectedSolanaProvider & {solana?: InjectedSolanaProvider};
  xnft?: {solana?: InjectedSolanaProvider};
}

interface PendingMobileSession {
  providerId: 'phantom' | 'solflare' | 'backpack';
  dappPublicKey: string;
  dappSecretKey: string;
  createdAt: number;
}

interface PendingMobileStore {
  latest?: PendingMobileSession;
  byProvider?: Record<string, PendingMobileSession>;
}

interface ConnectedMobileSession {
  providerId: SolanaProviderId;
  providerName: string;
  connectionType: 'mobile-deeplink';
  publicKey: string;
  walletEncKey?: string;
}

type DeeplinkProviderId = 'phantom' | 'solflare' | 'backpack';

const MOBILE_PENDING_KEY = 'vm_mobile_wallet_pending_v2';
const MOBILE_CONNECTED_KEY = 'vm_mobile_wallet_connected_v2';
const LEGACY_MOBILE_CONNECTED_KEY = 'vm_mobile_wallet_connected_v1';
const DESKTOP_SESSION_KEY = 'vm_desktop_wallet_session_v1';
const PENDING_TTL_MS = 15 * 60 * 1000;
const SOLANA_PUBKEY_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface WalletStandardEventsFeature {
  on: (
    event: 'change',
    listener: (properties: {accounts?: readonly {address: string; chains?: readonly string[]}[]}) => void,
  ) => () => void;
}

@Injectable({providedIn: 'root'})
export class WalletService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly isModalOpen = signal(false);
  readonly isMobileBrowser = signal(false);
  readonly isEmbeddedFrame = signal(false);
  private readonly detectionTick = signal(0);
  private readonly standardWallets = signal<Map<SolanaProviderId, Wallet>>(new Map());
  private callbackHandled = false;
  private deeplinkFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private extensionCleanup: (() => void) | null = null;
  private readonly serviceCleanups: (() => void)[] = [];

  readonly state = signal<WalletConnectionState>({
    status: 'disconnected',
    lifecycleStep: 'disconnected',
    providerId: null,
    providerName: null,
    connectionType: null,
    publicKey: null,
    shortAddress: null,
    solBalance: null,
    errorMessage: null,
    pendingDeeplinkUrl: null,
    pendingCustomSchemeUrl: null,
  });

  readonly isConnected = computed(() => this.state().status === 'connected');

  readonly lifecycleLabel = computed(() => {
    const step = this.state().lifecycleStep;
    const name = this.state().providerName || 'wallet';
    switch (step) {
      case 'wallet_selected':
        return `Selected ${name}`;
      case 'request_initiated':
        return `Initiating ${name} connection request...`;
      case 'waiting_for_authorization':
        return `Waiting for authorization in ${name}...`;
      case 'authorization_approved':
        return `Authorization approved by ${name}`;
      case 'wallet_connected':
        return `Connected via ${name}`;
      case 'error':
        return `Connection issue with ${name}`;
      default:
        return 'Disconnected';
    }
  });

  readonly providers = computed<WalletProviderInfo[]>(() => {
    this.detectionTick();
    const isMobile = this.isMobileBrowser();
    const stdMap = this.standardWallets();
    const win = isPlatformBrowser(this.platformId)
      ? (window as SolanaWindow)
      : null;

    const phantomInstalled = Boolean(
      win?.phantom?.solana?.isPhantom ||
        (win?.solana?.isPhantom && !win?.solana?.isSolflare && !win?.solana?.isBackpack) ||
        stdMap.has('phantom'),
    );
    const solflareInstalled = Boolean(
      win?.solflare?.isSolflare ||
        (win?.solflare && typeof win.solflare.connect === 'function') ||
        win?.solana?.isSolflare ||
        stdMap.has('solflare'),
    );
    const backpackInstalled = Boolean(
      win?.backpack?.isBackpack ||
        typeof win?.backpack?.solana?.connect === 'function' ||
        typeof win?.backpack?.connect === 'function' ||
        typeof win?.xnft?.solana?.connect === 'function' ||
        win?.solana?.isBackpack ||
        stdMap.has('backpack'),
    );

    const currentUrl = isPlatformBrowser(this.platformId) ? window.location.href : '';
    const origin = isPlatformBrowser(this.platformId) ? window.location.origin : '';

    return [
      {
        id: 'phantom',
        name: 'Phantom',
        subtitle: phantomInstalled
          ? 'Detected in browser — click to approve'
          : isMobile
            ? 'Approve connection in Phantom app'
            : 'Browser extension not detected',
        installed: phantomInstalled,
        connectionMethod: phantomInstalled
          ? 'injected'
          : isMobile
            ? 'mobile-deeplink'
            : 'unavailable',
        installUrl: 'https://phantom.com/download',
        mobileBrowseUrl: this.buildMobileBrowseUrl('phantom', currentUrl, origin),
      },
      {
        id: 'solflare',
        name: 'Solflare',
        subtitle: solflareInstalled
          ? 'Detected in browser — click to approve'
          : isMobile
            ? 'Approve connection in Solflare app'
            : 'Browser extension not detected',
        installed: solflareInstalled,
        connectionMethod: solflareInstalled
          ? stdMap.has('solflare')
            ? 'wallet-standard'
            : 'injected'
          : isMobile
            ? 'mobile-deeplink'
            : 'unavailable',
        installUrl: 'https://solflare.com/',
        mobileBrowseUrl: this.buildMobileBrowseUrl('solflare', currentUrl, origin),
      },
      {
        id: 'backpack',
        name: 'Backpack',
        subtitle: backpackInstalled
          ? 'Detected in browser — click to approve'
          : isMobile
            ? 'Approve connection in Backpack app'
            : 'Browser extension not detected',
        installed: backpackInstalled,
        connectionMethod: backpackInstalled
          ? stdMap.has('backpack')
            ? 'wallet-standard'
            : 'injected'
          : isMobile
            ? 'mobile-deeplink'
            : 'unavailable',
        installUrl: 'https://backpack.app/',
        mobileBrowseUrl: this.buildMobileBrowseUrl('backpack', currentUrl, origin),
      },
    ];
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.isMobileBrowser.set(this.detectMobileBrowser());
      this.isEmbeddedFrame.set(this.detectEmbeddedFrame());
      this.registerWalletStandardDiscovery();
      this.restoreOrHandleMobileCallback();
      this.scheduleAutoConnectFromWalletBrowser();

      // Re-scan shortly after hydration for late-injecting browser extensions
      const t1 = setTimeout(() => this.detectionTick.update((n) => n + 1), 250);
      const t2 = setTimeout(() => this.detectionTick.update((n) => n + 1), 900);

      // Handle returning to browser tab when user closes wallet app without approving
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          this.handleVisibilityReturn();
        }
      };
      const onPageShow = () => {
        this.handleVisibilityReturn();
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('pageshow', onPageShow);

      this.serviceCleanups.push(() => {
        clearTimeout(t1);
        clearTimeout(t2);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pageshow', onPageShow);
      });

      this.destroyRef.onDestroy(() => {
        this.clearDeeplinkTimer();
        this.detachExtensionListeners();
        for (const fn of this.serviceCleanups) {
          try {
            fn();
          } catch {
            // Ignore cleanup failure
          }
        }
      });
    }
  }

  openModal(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.detectionTick.update((n) => n + 1);
    }
    this.state.update((s) => ({
      ...s,
      errorMessage: null,
      pendingDeeplinkUrl: null,
      pendingCustomSchemeUrl: null,
      status: s.status === 'error' ? 'disconnected' : s.status,
      lifecycleStep: s.status === 'error' ? 'disconnected' : s.lifecycleStep,
    }));
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.clearDeeplinkTimer();
    if (this.state().status === 'connecting') {
      this.state.update((s) => ({
        ...s,
        status: 'disconnected',
        lifecycleStep: 'disconnected',
        providerId: null,
        providerName: null,
        connectionType: null,
        errorMessage: null,
        pendingDeeplinkUrl: null,
        pendingCustomSchemeUrl: null,
      }));
    }
    this.isModalOpen.set(false);
  }

  getMobileBrowseUrl(providerId: SolanaProviderId): string {
    return (
      this.providers().find((p) => p.id === providerId)?.mobileBrowseUrl ??
      'https://phantom.com/'
    );
  }

  getInstallUrl(providerId: SolanaProviderId): string {
    return (
      this.providers().find((p) => p.id === providerId)?.installUrl ??
      'https://phantom.com/'
    );
  }

  getCurrentTopUrl(): string {
    return isPlatformBrowser(this.platformId) ? window.location.href : '/';
  }

  async connect(providerId: SolanaProviderId): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId)) return false;
    this.clearDeeplinkTimer();

    const providerLabel = this.getProviderLabel(providerId);
    const injected = this.resolveInjectedProvider(providerId);
    const standardWallet = this.standardWallets().get(providerId) ?? null;

    // 1. Desktop Extension or In-App Mobile Wallet Browser
    const shouldConnectExtension =
      Boolean(injected) || Boolean(standardWallet);

    if (shouldConnectExtension) {
      this.setConnectingState(providerId, providerLabel, 'wallet_selected', null);
      this.setConnectingState(
        providerId,
        providerLabel,
        'waiting_for_authorization',
        standardWallet && providerId !== 'phantom' ? 'wallet-standard' : 'extension',
      );

      try {
        let pubKey = '';
        let usedType: 'extension' | 'wallet-standard' = 'extension';

        if (providerId === 'phantom' && injected) {
          pubKey = await this.connectInjectedProvider(injected, true);
          usedType = 'extension';
        } else if (standardWallet) {
          try {
            pubKey = await this.connectStandardWallet(standardWallet);
            usedType = 'wallet-standard';
          } catch (stdErr) {
            if (injected) {
              pubKey = await this.connectInjectedProvider(injected, false);
              usedType = 'extension';
            } else {
              throw stdErr;
            }
          }
        } else if (injected) {
          pubKey = await this.connectInjectedProvider(injected, providerId === 'phantom');
          usedType = 'extension';
        }

        if (!SOLANA_PUBKEY_REGEX.test(pubKey)) {
          throw new Error(`${providerLabel} did not return a valid wallet address.`);
        }

        this.completeConnectedSession(providerId, providerLabel, usedType, pubKey);
        return true;
      } catch (err) {
        const message = this.formatProviderError(err, providerLabel);
        this.state.set({
          status: 'error',
          lifecycleStep: 'error',
          providerId,
          providerName: providerLabel,
          connectionType: null,
          publicKey: null,
          shortAddress: null,
          solBalance: null,
          errorMessage: message,
          pendingDeeplinkUrl: null,
          pendingCustomSchemeUrl: null,
        });
        return false;
      }
    }

    // 2. External Mobile Browser (Android & iOS): use provider's official mobile approval link
    if (this.isMobileBrowser() && this.isDeeplinkProvider(providerId)) {
      this.initiateMobileDeepLink(providerId);
      return false;
    }

    // 3. Desktop Browser without Wallet Extension installed
    this.state.set({
      status: 'error',
      lifecycleStep: 'error',
      providerId,
      providerName: providerLabel,
      connectionType: null,
      publicKey: null,
      shortAddress: null,
      solBalance: null,
      errorMessage: `${providerLabel} wallet extension was not detected in this browser. Install ${providerLabel} or explore Demo Mode without a wallet.`,
      pendingDeeplinkUrl: null,
      pendingCustomSchemeUrl: null,
    });
    return false;
  }

  connectViaUniversalLink(providerId: DeeplinkProviderId): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.initiateMobileDeepLink(providerId);
  }

  processCurrentCallbackUrl(routeProvider?: string): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    return this.handleCallbackIfPresent(routeProvider);
  }

  async disconnect(): Promise<void> {
    this.clearDeeplinkTimer();
    this.detachExtensionListeners();
    const current = this.state();
    if (isPlatformBrowser(this.platformId)) {
      if (current.providerId) {
        const injected = this.resolveInjectedProvider(current.providerId);
        const std = this.standardWallets().get(current.providerId);
        const stdDisconnect = std?.features?.['standard:disconnect'] as
          | WalletStandardDisconnectFeature
          | undefined;
        try {
          await injected?.disconnect?.();
          await stdDisconnect?.disconnect?.();
        } catch {
          // Ignore adapter disconnect errors
        }
      }
      this.clearMobileStorage();
      this.removeStorage(DESKTOP_SESSION_KEY);
    }

    this.state.set({
      status: 'disconnected',
      lifecycleStep: 'disconnected',
      providerId: null,
      providerName: null,
      connectionType: null,
      publicKey: null,
      shortAddress: null,
      solBalance: null,
      errorMessage: null,
      pendingDeeplinkUrl: null,
      pendingCustomSchemeUrl: null,
    });
  }

  private async connectInjectedProvider(
    injected: InjectedSolanaProvider,
    passOnlyIfTrusted: boolean,
  ): Promise<string> {
    let rawResponse: unknown;
    try {
      rawResponse = passOnlyIfTrusted
        ? await injected.connect({onlyIfTrusted: false})
        : await injected.connect();
    } catch (err) {
      // Some injected wrappers reject unrecognized option objects; retry bare connect() only if error is not explicit user rejection
      if (passOnlyIfTrusted && !this.isUserRejectionError(err)) {
        rawResponse = await injected.connect();
      } else {
        throw err;
      }
    }

    const fromResponse =
      typeof rawResponse === 'object' && rawResponse !== null && 'publicKey' in rawResponse
        ? (rawResponse as {publicKey?: {toString(): string}}).publicKey?.toString()
        : undefined;

    let pubKey = fromResponse || injected.publicKey?.toString() || '';

    // Certain extensions (like Solflare legacy wrapper) emit 'connect' slightly after resolving
    if (!SOLANA_PUBKEY_REGEX.test(pubKey) && typeof injected.on === 'function') {
      pubKey = await this.waitForInjectedPublicKey(injected, 900);
    }

    return pubKey;
  }

  private waitForInjectedPublicKey(
    injected: InjectedSolanaProvider,
    timeoutMs: number,
  ): Promise<string> {
    return new Promise((resolve) => {
      const existing = injected.publicKey?.toString() || '';
      if (SOLANA_PUBKEY_REGEX.test(existing)) {
        resolve(existing);
        return;
      }

      let finished = false;
      const done = (val: string) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try {
          injected.off?.('connect', onConnect);
          injected.removeListener?.('connect', onConnect);
        } catch {
          // Ignore cleanup failure
        }
        resolve(val);
      };

      const onConnect = (...args: unknown[]) => {
        const argKey =
          args[0] && typeof (args[0] as {toString?: () => string}).toString === 'function'
            ? (args[0] as {toString(): string}).toString()
            : '';
        const resolvedKey = argKey || injected.publicKey?.toString() || '';
        done(resolvedKey);
      };

      try {
        injected.on?.('connect', onConnect);
      } catch {
        // Ignore if provider doesn't support .on
      }

      const timer = setTimeout(() => {
        done(injected.publicKey?.toString() || '');
      }, timeoutMs);
    });
  }

  private async connectStandardWallet(wallet: Wallet): Promise<string> {
    const connectFeature = wallet.features['standard:connect'] as
      | WalletStandardConnectFeature
      | undefined;

    if (!connectFeature || typeof connectFeature.connect !== 'function') {
      throw new Error(`${wallet.name} could not initiate a connection request.`);
    }

    let result: {accounts: readonly {address: string; chains?: readonly string[]}[]} | undefined;
    try {
      result = await connectFeature.connect({silent: false});
    } catch (err) {
      if (this.isUserRejectionError(err)) {
        throw err;
      }
      // Fallback without input object for stricter Wallet Standard adapters
      result = await connectFeature.connect();
    }

    const accounts =
      result?.accounts && result.accounts.length > 0
        ? result.accounts
        : wallet.accounts || [];

    const solAccount =
      accounts.find(
        (acc) =>
          (acc.chains?.some((c) => c.startsWith('solana:')) ?? false) &&
          SOLANA_PUBKEY_REGEX.test(acc.address),
      ) || accounts.find((acc) => SOLANA_PUBKEY_REGEX.test(acc.address));

    return solAccount?.address ?? '';
  }

  private initiateMobileDeepLink(providerId: DeeplinkProviderId): void {
    const providerName = this.getProviderLabel(providerId);
    this.setConnectingState(providerId, providerName, 'request_initiated', 'mobile-deeplink');

    const kp = nacl.box.keyPair();
    const dappPubKey = bs58.encode(kp.publicKey);
    const pending: PendingMobileSession = {
      providerId,
      dappPublicKey: dappPubKey,
      dappSecretKey: bs58.encode(kp.secretKey),
      createdAt: Date.now(),
    };

    const saved = this.savePendingSession(pending);
    if (!saved) {
      this.state.set({
        status: 'error',
        lifecycleStep: 'error',
        providerId,
        providerName,
        connectionType: null,
        publicKey: null,
        shortAddress: null,
        solBalance: null,
        errorMessage:
          'Browser storage is disabled, so VaultMind cannot store your temporary connection session. Enable site storage or open VaultMind inside your wallet app browser.',
      });
      return;
    }

    const origin = window.location.origin;
    const redirectLink = `${origin}/wallet-callback/${providerId}`;
    const params = new URLSearchParams({
      app_url: origin,
      dapp_encryption_public_key: dappPubKey,
      redirect_link: redirectLink,
      cluster: 'mainnet-beta',
    });

    const universalBase =
      providerId === 'phantom'
        ? 'https://phantom.com/ul/v1/connect'
        : providerId === 'solflare'
          ? 'https://solflare.com/ul/v1/connect'
          : 'https://backpack.app/ul/v1/connect';

    const customSchemeBase =
      providerId === 'phantom'
        ? 'phantom://v1/connect'
        : providerId === 'solflare'
          ? 'solflare://ul/v1/connect'
          : 'backpack://ul/v1/connect';

    const queryStr = params.toString();
    const deeplinkUrl = `${universalBase}?${queryStr}`;
    const customSchemeUrl = `${customSchemeBase}?${queryStr}`;

    this.state.set({
      status: 'connecting',
      lifecycleStep: 'waiting_for_authorization',
      providerId,
      providerName,
      connectionType: 'mobile-deeplink',
      publicKey: null,
      shortAddress: null,
      solBalance: null,
      errorMessage: null,
      pendingDeeplinkUrl: deeplinkUrl,
      pendingCustomSchemeUrl: customSchemeUrl,
    });

    // Launch via top-level navigation preserving user click gesture so Android/iOS OS App Links hand off to native wallet app
    this.launchExternalTopLevelUrl(deeplinkUrl);

    // If browser stayed on current tab (e.g. iframe blocked navigation or App Link wasn't intercepted by browser),
    // present direct top-level confirmation links, custom scheme link, and in-app browser option.
    this.clearDeeplinkTimer();
    this.deeplinkFallbackTimer = setTimeout(() => {
      const current = this.state();
      if (
        current.status === 'connecting' &&
        current.providerId === providerId &&
        current.connectionType === 'mobile-deeplink' &&
        document.visibilityState === 'visible'
      ) {
        this.state.set({
          status: 'error',
          lifecycleStep: 'waiting_for_authorization',
          providerId,
          providerName,
          connectionType: 'mobile-deeplink',
          publicKey: null,
          shortAddress: null,
          solBalance: null,
          errorMessage: `Tap "Approve in ${providerName}" below to open the ${providerName} approval prompt and grant read-only access.`,
          pendingDeeplinkUrl: deeplinkUrl,
          pendingCustomSchemeUrl: customSchemeUrl,
        });
      }
    }, 2200);
  }

  private launchExternalTopLevelUrl(url: string): void {
    try {
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_top';
      anchor.rel = 'noopener noreferrer';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return;
    } catch {
      // Fallback below
    }

    try {
      if (window.top && window.top !== window) {
        window.top.location.href = url;
        return;
      }
    } catch {
      // Cross-origin window.top assignment blocked; fall through to window.location.assign
    }
    window.location.assign(url);
  }

  private handleVisibilityReturn(): void {
    const current = this.state();
    if (
      current.status === 'connecting' &&
      current.connectionType === 'mobile-deeplink' &&
      current.providerId &&
      current.pendingDeeplinkUrl
    ) {
      // Wait briefly in case browser is finishing redirect to /wallet-callback/:provider
      setTimeout(() => {
        const after = this.state();
        if (
          after.status === 'connecting' &&
          after.connectionType === 'mobile-deeplink' &&
          document.visibilityState === 'visible' &&
          !window.location.pathname.startsWith('/wallet-callback')
        ) {
          const name = after.providerName || 'your wallet';
          this.state.update((s) => ({
            ...s,
            status: 'error',
            lifecycleStep: 'error',
            errorMessage: `Returned from ${name} before approval completed. Tap "Approve in ${name}" below to try again or approve inside ${name}'s browser.`,
          }));
        }
      }, 900);
    }
  }

  private completeConnectedSession(
    providerId: SolanaProviderId,
    providerName: string,
    connectionType: 'extension' | 'wallet-standard' | 'mobile-deeplink',
    pubKey: string,
    walletEncKey?: string,
  ): void {
    this.clearDeeplinkTimer();
    const shortAddress = `${pubKey.slice(0, 4)}...${pubKey.slice(-4)}`;

    if (connectionType === 'mobile-deeplink') {
      const sessionRecord: ConnectedMobileSession = {
        providerId,
        providerName,
        connectionType,
        publicKey: pubKey,
        walletEncKey,
      };
      this.writeStorage(MOBILE_CONNECTED_KEY, JSON.stringify(sessionRecord));
    } else {
      this.writeStorage(
        DESKTOP_SESSION_KEY,
        JSON.stringify({providerId, providerName}),
      );
      this.attachExtensionListeners(providerId, providerName, connectionType);
    }

    // Establish connected state immediately upon authorization — NEVER gated on RPC or SOL balance
    this.state.set({
      status: 'connected',
      lifecycleStep: 'wallet_connected',
      providerId,
      providerName,
      connectionType,
      publicKey: pubKey,
      shortAddress,
      solBalance: null,
      errorMessage: null,
      pendingDeeplinkUrl: null,
      pendingCustomSchemeUrl: null,
    });

    this.isModalOpen.set(false);

    // Fetch SOL balance in background without delaying or failing wallet connection
    void this.fetchSolBalance(pubKey).then((bal) => {
      this.state.update((s) => (s.publicKey === pubKey ? {...s, solBalance: bal} : s));
    });
  }

  private attachExtensionListeners(
    providerId: SolanaProviderId,
    providerName: string,
    connectionType: 'extension' | 'wallet-standard',
  ): void {
    this.detachExtensionListeners();
    const cleanups: (() => void)[] = [];

    const std = this.standardWallets().get(providerId);
    const eventsFeature = std?.features?.['standard:events'] as
      | WalletStandardEventsFeature
      | undefined;

    if (eventsFeature && typeof eventsFeature.on === 'function') {
      try {
        const unsub = eventsFeature.on('change', ({accounts}) => {
          if (!accounts || accounts.length === 0) {
            void this.disconnect();
            return;
          }
          const nextAcc =
            accounts.find(
              (a) =>
                (a.chains?.some((c) => c.startsWith('solana:')) ?? false) &&
                SOLANA_PUBKEY_REGEX.test(a.address),
            ) || accounts.find((a) => SOLANA_PUBKEY_REGEX.test(a.address));

          if (!nextAcc) {
            void this.disconnect();
            return;
          }
          if (nextAcc.address !== this.state().publicKey) {
            this.completeConnectedSession(
              providerId,
              providerName,
              connectionType,
              nextAcc.address,
            );
          }
        });
        if (typeof unsub === 'function') {
          cleanups.push(unsub);
        }
      } catch {
        // Ignore non-standard event registration error
      }
    }

    const injected = this.resolveInjectedProvider(providerId);
    if (injected && typeof injected.on === 'function') {
      const onAccountChanged = (...args: unknown[]) => {
        const nextKey =
          args[0] && typeof (args[0] as {toString?: () => string}).toString === 'function'
            ? (args[0] as {toString(): string}).toString()
            : injected.publicKey?.toString() || '';

        if (!nextKey || !SOLANA_PUBKEY_REGEX.test(nextKey)) {
          void this.disconnect();
          return;
        }
        if (nextKey !== this.state().publicKey) {
          this.completeConnectedSession(providerId, providerName, connectionType, nextKey);
        }
      };

      const onDisconnect = () => {
        void this.disconnect();
      };

      try {
        injected.on('accountChanged', onAccountChanged);
        injected.on('disconnect', onDisconnect);
        cleanups.push(() => {
          try {
            injected.off?.('accountChanged', onAccountChanged);
            injected.removeListener?.('accountChanged', onAccountChanged);
            injected.off?.('disconnect', onDisconnect);
            injected.removeListener?.('disconnect', onDisconnect);
          } catch {
            // Ignore cleanup failure
          }
        });
      } catch {
        // Ignore legacy listener error
      }
    }

    if (cleanups.length > 0) {
      this.extensionCleanup = () => {
        for (const fn of cleanups) fn();
      };
    }
  }

  private detachExtensionListeners(): void {
    if (this.extensionCleanup) {
      try {
        this.extensionCleanup();
      } catch {
        // Ignore listener cleanup errors
      }
      this.extensionCleanup = null;
    }
  }

  private setConnectingState(
    providerId: SolanaProviderId,
    providerName: string,
    lifecycleStep: WalletLifecycleStep,
    connectionType: WalletConnectionState['connectionType'],
  ): void {
    this.state.update((s) => ({
      ...s,
      status: 'connecting',
      lifecycleStep,
      providerId,
      providerName,
      connectionType,
      errorMessage: null,
      pendingDeeplinkUrl: null,
      pendingCustomSchemeUrl: null,
    }));
  }

  private buildMobileBrowseUrl(
    providerId: SolanaProviderId,
    currentUrl: string,
    origin: string,
  ): string {
    if (!currentUrl) {
      return providerId === 'phantom'
        ? 'https://phantom.com/'
        : providerId === 'solflare'
          ? 'https://solflare.com/'
          : 'https://backpack.app/';
    }
    let targetUrl = currentUrl;
    try {
      const parsed = new URL(currentUrl);
      parsed.searchParams.set('vm_autoconnect', providerId);
      targetUrl = parsed.toString();
    } catch {
      // Keep original URL if parsing fails
    }

    if (providerId === 'phantom') {
      return `https://phantom.com/ul/browse/${encodeURIComponent(targetUrl)}?ref=${encodeURIComponent(origin)}`;
    }
    if (providerId === 'solflare') {
      return `https://solflare.com/ul/v1/browse/${encodeURIComponent(targetUrl)}?ref=${encodeURIComponent(origin)}`;
    }
    return `https://backpack.app/ul/v1/browse/${encodeURIComponent(targetUrl)}?ref=${encodeURIComponent(origin)}`;
  }

  private scheduleAutoConnectFromWalletBrowser(): void {
    let requested: SolanaProviderId | null = null;
    try {
      const url = new URL(window.location.href);
      const param = url.searchParams.get('vm_autoconnect');
      if (param === 'phantom' || param === 'solflare' || param === 'backpack') {
        requested = param;
        url.searchParams.delete('vm_autoconnect');
        const cleaned = url.pathname + (url.search ? url.search : '') + url.hash;
        window.history.replaceState({}, '', cleaned);
      }
    } catch {
      return;
    }

    if (!requested) return;
    const providerId = requested;

    const attempt = async (retriesRemaining: number) => {
      if (this.state().status === 'connected' || this.state().status === 'connecting') {
        return;
      }
      const hasInjected =
        Boolean(this.resolveInjectedProvider(providerId)) ||
        this.standardWallets().has(providerId);

      if (hasInjected) {
        const ok = await this.connect(providerId);
        // Inside mobile in-app browsers, if auto-connect without user click was rejected/ignored, open modal cleanly so user sees 1-tap Connect
        if (!ok && !this.isConnected()) {
          this.openModal();
        }
        return;
      }

      if (retriesRemaining > 0) {
        setTimeout(() => {
          void attempt(retriesRemaining - 1);
        }, 300);
      } else {
        this.openModal();
      }
    };

    // Poll up to 6s (20 x 300ms) for wallet browser WebView provider injection
    setTimeout(() => {
      void attempt(20);
    }, 150);
  }

  private restoreOrHandleMobileCallback(): void {
    const handledCallback = this.handleCallbackIfPresent();
    if (handledCallback) return;

    // 1. Restore an already-established mobile wallet session (minimal public metadata only)
    try {
      const saved =
        this.readStorage(MOBILE_CONNECTED_KEY) ??
        this.readStorage(LEGACY_MOBILE_CONNECTED_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ConnectedMobileSession;
        if (SOLANA_PUBKEY_REGEX.test(parsed.publicKey)) {
          this.state.set({
            status: 'connected',
            lifecycleStep: 'wallet_connected',
            providerId: parsed.providerId,
            providerName: parsed.providerName,
            connectionType: 'mobile-deeplink',
            publicKey: parsed.publicKey,
            shortAddress: `${parsed.publicKey.slice(0, 4)}...${parsed.publicKey.slice(-4)}`,
            solBalance: null,
            errorMessage: null,
            pendingDeeplinkUrl: null,
            pendingCustomSchemeUrl: null,
          });
          void this.fetchSolBalance(parsed.publicKey).then((bal) => {
            this.state.update((s) =>
              s.publicKey === parsed.publicKey ? {...s, solBalance: bal} : s,
            );
          });
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    // 2. Restore previously trusted browser extension session silently (no popup)
    this.scheduleSilentDesktopRestore();
  }

  private scheduleSilentDesktopRestore(): void {
    let savedDesktop: {providerId: SolanaProviderId; providerName: string} | null = null;
    try {
      const raw = this.readStorage(DESKTOP_SESSION_KEY);
      if (raw) {
        savedDesktop = JSON.parse(raw) as {
          providerId: SolanaProviderId;
          providerName: string;
        };
      }
    } catch {
      return;
    }

    if (!savedDesktop?.providerId) return;
    const {providerId, providerName} = savedDesktop;

    const tryRestore = async (retries: number) => {
      if (this.state().status === 'connected' || this.state().status === 'connecting') {
        return;
      }
      const std = this.standardWallets().get(providerId);
      const injected = this.resolveInjectedProvider(providerId);

      if (!std && !injected) {
        if (retries > 0) {
          setTimeout(() => void tryRestore(retries - 1), 300);
        }
        return;
      }

      try {
        let pubKey = '';
        let type: 'extension' | 'wallet-standard' = 'extension';

        if (providerId === 'phantom' && injected) {
          const res = await injected.connect({onlyIfTrusted: true});
          pubKey =
            (typeof res === 'object' && res !== null && 'publicKey' in res
              ? (res as {publicKey?: {toString(): string}}).publicKey?.toString()
              : undefined) ||
            injected.publicKey?.toString() ||
            '';
          type = 'extension';
        } else if (std?.features?.['standard:connect']) {
          const connectFeature = std.features['standard:connect'] as WalletStandardConnectFeature;
          const res = await connectFeature.connect({silent: true});
          const accs = res?.accounts?.length ? res.accounts : std.accounts || [];
          const matched = accs.find((a) => SOLANA_PUBKEY_REGEX.test(a.address));
          pubKey = matched?.address ?? '';
          type = 'wallet-standard';
        } else if (injected?.publicKey) {
          pubKey = injected.publicKey.toString();
          type = 'extension';
        }

        if (SOLANA_PUBKEY_REGEX.test(pubKey)) {
          this.completeConnectedSession(
            providerId,
            providerName || this.getProviderLabel(providerId),
            type,
            pubKey,
          );
        }
      } catch {
        // Silent restore declined or unsupported — clear saved hint so we don't retry unexpectedly
        this.removeStorage(DESKTOP_SESSION_KEY);
      }
    };

    setTimeout(() => void tryRestore(4), 200);
  }

  private handleCallbackIfPresent(routeProvider?: string): boolean {
    const url = new URL(window.location.href);
    const pathMatch = url.pathname.match(
      /^\/wallet-callback\/(phantom|solflare|backpack)\/?$/,
    );
    const isLegacyQueryCallback = url.searchParams.get('vm_wallet_callback') === '1';

    if (!pathMatch && !isLegacyQueryCallback) {
      return false;
    }

    if (this.callbackHandled) {
      return true;
    }
    this.callbackHandled = true;
    this.clearDeeplinkTimer();

    const providerParam =
      routeProvider || pathMatch?.[1] || url.searchParams.get('provider');
    const providerId: DeeplinkProviderId =
      providerParam === 'solflare'
        ? 'solflare'
        : providerParam === 'backpack'
          ? 'backpack'
          : 'phantom';
    const providerName = this.getProviderLabel(providerId);

    const errorCode = url.searchParams.get('errorCode');
    const errorMessage = url.searchParams.get('errorMessage');

    // Match all wallet encryption pubkey param conventions (phantom_, solflare_, backpack_, wallet_, or any *_encryption_public_key)
    let walletEncKey =
      url.searchParams.get('phantom_encryption_public_key') ||
      url.searchParams.get('solflare_encryption_public_key') ||
      url.searchParams.get('backpack_encryption_public_key') ||
      url.searchParams.get('wallet_encryption_public_key');

    if (!walletEncKey) {
      for (const [key, val] of url.searchParams.entries()) {
        if (key.endsWith('_encryption_public_key') && val) {
          walletEncKey = val;
          break;
        }
      }
    }

    const nonce = url.searchParams.get('nonce');
    const data = url.searchParams.get('data');

    if (isLegacyQueryCallback) {
      this.cleanCallbackQueryParams(url);
    }

    if (errorCode || errorMessage) {
      this.consumePendingSession(providerId);
      const isRejected =
        errorCode === '4001' ||
        (errorMessage || '').toLowerCase().includes('reject') ||
        (errorMessage || '').toLowerCase().includes('declin') ||
        (errorMessage || '').toLowerCase().includes('cancel');
      this.state.set({
        status: 'error',
        lifecycleStep: 'error',
        providerId,
        providerName,
        connectionType: null,
        publicKey: null,
        shortAddress: null,
        solBalance: null,
        errorMessage: isRejected
          ? `Connection request was declined in ${providerName}. Approve the prompt in ${providerName} when ready to connect.`
          : errorMessage || `Connection request was not approved in ${providerName}.`,
      });
      this.isModalOpen.set(true);
      return true;
    }

    if (walletEncKey && nonce && data) {
      try {
        const pending = this.consumePendingSession(providerId);
        if (!pending) {
          throw new Error(
            'Your wallet approval session expired or was cleared. Tap Connect again to retry.',
          );
        }

        if (Date.now() - pending.createdAt > PENDING_TTL_MS) {
          throw new Error(
            'Wallet approval session expired after 15 minutes. Tap Connect again.',
          );
        }

        const sharedSecret = nacl.box.before(
          bs58.decode(walletEncKey),
          bs58.decode(pending.dappSecretKey),
        );
        const decryptedBytes = nacl.box.open.after(
          bs58.decode(data),
          bs58.decode(nonce),
          sharedSecret,
        );

        if (!decryptedBytes) {
          throw new Error('Could not verify the wallet approval response. Please try connecting again.');
        }

        const decoded = JSON.parse(new TextDecoder().decode(decryptedBytes)) as {
          public_key?: string;
        };
        const pubKey = decoded.public_key ?? '';

        if (!SOLANA_PUBKEY_REGEX.test(pubKey)) {
          throw new Error('Your wallet did not return a valid Solana address.');
        }

        this.completeConnectedSession(
          pending.providerId,
          this.getProviderLabel(pending.providerId),
          'mobile-deeplink',
          pubKey,
          walletEncKey,
        );
        return true;
      } catch (err) {
        this.state.set({
          status: 'error',
          lifecycleStep: 'error',
          providerId,
          providerName,
          connectionType: null,
          publicKey: null,
          shortAddress: null,
          solBalance: null,
          errorMessage:
            err instanceof Error
              ? err.message
              : `Could not complete ${providerName} mobile approval.`,
        });
        this.isModalOpen.set(true);
        return true;
      }
    }

    // Callback route reached without approval payload or error params
    this.consumePendingSession(providerId);
    this.state.set({
      status: 'error',
      lifecycleStep: 'error',
      providerId,
      providerName,
      connectionType: null,
      publicKey: null,
      shortAddress: null,
      solBalance: null,
      errorMessage: `Returned from ${providerName} without completing approval. Try again or open VaultMind directly inside ${providerName}'s browser.`,
    });
    this.isModalOpen.set(true);
    return true;
  }

  private savePendingSession(session: PendingMobileSession): boolean {
    let store: PendingMobileStore = {};
    try {
      const existing = this.readStorage(MOBILE_PENDING_KEY);
      if (existing) {
        store = JSON.parse(existing) as PendingMobileStore;
      }
    } catch {
      store = {};
    }

    store.latest = session;
    store.byProvider = {
      ...(store.byProvider ?? {}),
      [session.providerId]: session,
    };

    return this.writeStorage(MOBILE_PENDING_KEY, JSON.stringify(store));
  }

  private consumePendingSession(providerId: DeeplinkProviderId): PendingMobileSession | null {
    const raw = this.readStorage(MOBILE_PENDING_KEY);
    this.removeStorage(MOBILE_PENDING_KEY);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as PendingMobileStore | PendingMobileSession;
      if ('dappSecretKey' in parsed && typeof parsed.dappSecretKey === 'string') {
        return parsed;
      }
      const store = parsed as PendingMobileStore;
      return store.byProvider?.[providerId] ?? store.latest ?? null;
    } catch {
      return null;
    }
  }

  private formatProviderError(err: unknown, providerLabel: string): string {
    if (this.isUserRejectionError(err)) {
      return `Connection request was declined in ${providerLabel}. Approve the prompt in ${providerLabel} to connect.`;
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return `Unable to connect to ${providerLabel}.`;
  }

  private isUserRejectionError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const rec = err as {code?: number | string; message?: string; name?: string};
    const msg = (rec.message || '').toLowerCase();
    return (
      rec.code === 4001 ||
      msg.includes('user rejected') ||
      msg.includes('rejected') ||
      msg.includes('declined') ||
      msg.includes('cancelled') ||
      msg.includes('canceled')
    );
  }

  private cleanCallbackQueryParams(url: URL): void {
    const keysToRemove = [
      'vm_wallet_callback',
      'provider',
      'phantom_encryption_public_key',
      'solflare_encryption_public_key',
      'backpack_encryption_public_key',
      'wallet_encryption_public_key',
      'nonce',
      'data',
      'errorCode',
      'errorMessage',
    ];
    for (const k of keysToRemove) {
      url.searchParams.delete(k);
    }
    const cleanPath = url.pathname + (url.search ? url.search : '') + url.hash;
    window.history.replaceState({}, '', cleanPath);
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key) ?? sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): boolean {
    let ok = false;
    try {
      localStorage.setItem(key, value);
      ok = true;
    } catch {
      // Ignore storage error
    }
    try {
      sessionStorage.setItem(key, value);
      ok = true;
    } catch {
      // Ignore storage error
    }
    return ok;
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }

  private clearMobileStorage(): void {
    this.removeStorage(MOBILE_PENDING_KEY);
    this.removeStorage(MOBILE_CONNECTED_KEY);
    this.removeStorage(LEGACY_MOBILE_CONNECTED_KEY);
  }

  private clearDeeplinkTimer(): void {
    if (this.deeplinkFallbackTimer !== null) {
      clearTimeout(this.deeplinkFallbackTimer);
      this.deeplinkFallbackTimer = null;
    }
  }

  private registerWalletStandardDiscovery(): void {
    try {
      const api = DEPRECATED_getWallets();

      const syncFromRegistry = (registered: readonly Wallet[]) => {
        const next = new Map<SolanaProviderId, Wallet>();
        for (const wallet of registered) {
          const supportsSolana = wallet.chains?.some((c) => c.startsWith('solana:')) ?? false;
          const hasConnect = Boolean(wallet.features?.['standard:connect']);
          if (!supportsSolana || !hasConnect) continue;

          const id = this.mapWalletStandardId(wallet.name);
          next.set(id, wallet);
        }
        this.standardWallets.set(next);
        this.detectionTick.update((n) => n + 1);
      };

      syncFromRegistry(api.get());
      const offRegister = api.on('register', () => syncFromRegistry(api.get()));
      const offUnregister = api.on('unregister', () => syncFromRegistry(api.get()));
      if (typeof offRegister === 'function') this.serviceCleanups.push(offRegister);
      if (typeof offUnregister === 'function') this.serviceCleanups.push(offUnregister);
    } catch {
      // Fallback: continue with injected global detection if Wallet Standard registry unavailable
    }
  }

  private mapWalletStandardId(walletName: string): SolanaProviderId {
    const lower = (walletName || '').toLowerCase();
    if (lower.includes('phantom')) return 'phantom';
    if (lower.includes('solflare')) return 'solflare';
    if (lower.includes('backpack')) return 'backpack';
    const slug = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'wallet';
    return `std:${slug}`;
  }

  private detectMobileBrowser(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const ipadDesktopUa =
      navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    return mobileUa || ipadDesktopUa;
  }

  private detectEmbeddedFrame(): boolean {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }

  private getProviderLabel(providerId: SolanaProviderId): string {
    if (providerId === 'phantom') return 'Phantom';
    if (providerId === 'solflare') return 'Solflare';
    if (providerId === 'backpack') return 'Backpack';
    const std = this.standardWallets().get(providerId);
    if (std?.name) return std.name;
    return providerId;
  }

  private resolveInjectedProvider(
    providerId: SolanaProviderId,
  ): InjectedSolanaProvider | null {
    const win = window as SolanaWindow;
    const isConnectable = (
      p: InjectedSolanaProvider | undefined | null,
    ): p is InjectedSolanaProvider => Boolean(p && typeof p.connect === 'function');

    if (providerId === 'phantom') {
      if (win.phantom?.solana?.isPhantom && isConnectable(win.phantom.solana)) {
        return win.phantom.solana;
      }
      if (
        win.solana?.isPhantom &&
        !win.solana.isSolflare &&
        !win.solana.isBackpack &&
        isConnectable(win.solana)
      ) {
        return win.solana;
      }
      return null;
    }
    if (providerId === 'solflare') {
      if (isConnectable(win.solflare)) {
        return win.solflare;
      }
      if (win.solana?.isSolflare && isConnectable(win.solana)) {
        return win.solana;
      }
      return null;
    }
    if (providerId === 'backpack') {
      if (isConnectable(win.backpack?.solana)) return win.backpack.solana;
      if (isConnectable(win.backpack)) return win.backpack;
      if (isConnectable(win.xnft?.solana)) return win.xnft.solana;
      if (win.solana?.isBackpack && isConnectable(win.solana)) return win.solana;
      return null;
    }
    if (providerId === 'std:browser-solana' && isConnectable(win.solana)) {
      return win.solana;
    }
    return null;
  }

  private isDeeplinkProvider(id: SolanaProviderId): id is DeeplinkProviderId {
    return id === 'phantom' || id === 'solflare' || id === 'backpack';
  }

  private async fetchSolBalance(address: string): Promise<number | null> {
    if (!SOLANA_PUBKEY_REGEX.test(address)) return null;
    try {
      const res = await fetch('/api/solana/balance', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({address}),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {sol?: number};
      return typeof data.sol === 'number' ? Number(data.sol.toFixed(4)) : null;
    } catch {
      return null;
    }
  }
}
