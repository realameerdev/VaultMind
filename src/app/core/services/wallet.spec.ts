import {TestBed} from '@angular/core/testing';
import {DEPRECATED_getWallets} from '@wallet-standard/app';
import type {Wallet} from '@wallet-standard/base';
import bs58 from 'bs58';
import nacl from 'tweetnacl';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TreasuryService} from './treasury';
import {WalletService} from './wallet';

const TEST_PUBKEY_A = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';
const TEST_PUBKEY_B = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

interface MutableSolanaWindow extends Window {
  phantom?: {solana?: Record<string, unknown>};
  solana?: Record<string, unknown>;
  solflare?: Record<string, unknown>;
  backpack?: Record<string, unknown>;
  xnft?: Record<string, unknown>;
}

function createFakeStandardWallet(opts: {
  name: string;
  address?: string;
  chains?: `${string}:${string}`[];
  onConnect?: (input?: {silent?: boolean}) => Promise<{accounts: readonly {address: string; chains: readonly `${string}:${string}`[]}[]}>;
}) {
  let changeListeners: ((props: {accounts?: readonly {address: string; chains?: readonly string[]}[]}) => void)[] = [];
  const chains = opts.chains ?? (['solana:mainnet'] as const);
  const address = opts.address ?? TEST_PUBKEY_A;

  const wallet: Wallet = {
    version: '1.0.0',
    name: opts.name,
    icon: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' as Wallet['icon'],
    chains,
    accounts: [],
    features: {
      'standard:connect': {
        version: '1.0.0',
        connect: vi.fn(async (input?: {silent?: boolean}) => {
          if (opts.onConnect) {
            return await opts.onConnect(input);
          }
          const acc = {
            address,
            publicKey: bs58.decode(address),
            chains,
            features: [] as const,
          };
          (wallet as {accounts: Wallet['accounts']}).accounts = [acc];
          return {accounts: [acc]};
        }),
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: vi.fn(async () => {
          (wallet as {accounts: Wallet['accounts']}).accounts = [];
        }),
      },
      'standard:events': {
        version: '1.0.0',
        on: (
          event: string,
          listener: (props: {accounts?: readonly {address: string; chains?: readonly string[]}[]}) => void,
        ) => {
          if (event === 'change') {
            changeListeners.push(listener);
          }
          return () => {
            changeListeners = changeListeners.filter((l) => l !== listener);
          };
        },
      },
    },
  };

  return {
    wallet,
    emitChange(nextAccounts: {address: string; chains?: readonly string[]}[]) {
      for (const listener of [...changeListeners]) {
        listener({accounts: nextAccounts});
      }
    },
  };
}

describe('WalletService Multi-Wallet Connection', () => {
  let unregisterCleanups: (() => void)[] = [];

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');

    const win = window as MutableSolanaWindow;
    delete win.phantom;
    delete win.solana;
    delete win.solflare;
    delete win.backpack;
    delete win.xnft;

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({sol: 0}), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      }),
    );

    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    for (const unregister of unregisterCleanups) {
      try {
        unregister();
      } catch {
        // Ignore cleanup failure
      }
    }
    unregisterCleanups = [];
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');

    const win = window as MutableSolanaWindow;
    delete win.phantom;
    delete win.solana;
    delete win.solflare;
    delete win.backpack;
    delete win.xnft;
  });

  it('connects Phantom desktop extension, verifies Base58 key, and disconnects cleanly', async () => {
    const phantomProvider = {
      isPhantom: true,
      publicKey: null as {toString(): string} | null,
      connect: vi.fn(async (opts?: {onlyIfTrusted?: boolean}) => {
        expect(opts).toEqual({onlyIfTrusted: false});
        phantomProvider.publicKey = {toString: () => TEST_PUBKEY_A};
        return {publicKey: phantomProvider.publicKey};
      }),
      disconnect: vi.fn(async () => {
        phantomProvider.publicKey = null;
      }),
      on: vi.fn(),
      off: vi.fn(),
    };

    (window as MutableSolanaWindow).phantom = {solana: phantomProvider};
    const wallet = TestBed.inject(WalletService);

    const ok = await wallet.connect('phantom');
    expect(ok).toBe(true);
    expect(wallet.isConnected()).toBe(true);
    expect(wallet.state().providerId).toBe('phantom');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
    expect(wallet.state().connectionType).toBe('extension');
    expect(localStorage.getItem('vm_desktop_wallet_session_v1')).toContain('phantom');

    await wallet.disconnect();
    expect(phantomProvider.disconnect).toHaveBeenCalledTimes(1);
    expect(wallet.isConnected()).toBe(false);
    expect(wallet.state().publicKey).toBeNull();
    expect(localStorage.getItem('vm_desktop_wallet_session_v1')).toBeNull();
  });

  it('connects Solflare via Wallet Standard without passing Phantom-only connect options', async () => {
    const fake = createFakeStandardWallet({
      name: 'Solflare',
      address: TEST_PUBKEY_A,
    });
    const registry = DEPRECATED_getWallets();
    unregisterCleanups.push(registry.register(fake.wallet));

    const wallet = TestBed.inject(WalletService);
    const solflareInfo = wallet.providers().find((p) => p.id === 'solflare');
    expect(solflareInfo?.installed).toBe(true);
    expect(solflareInfo?.connectionMethod).toBe('wallet-standard');

    const ok = await wallet.connect('solflare');
    expect(ok).toBe(true);
    expect(wallet.isConnected()).toBe(true);
    expect(wallet.state().providerId).toBe('solflare');
    expect(wallet.state().connectionType).toBe('wallet-standard');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
  });

  it('connects legacy injected Solflare via delayed connect event when publicKey is populated asynchronously', async () => {
    const listeners: Record<string, ((...args: unknown[]) => void) | undefined> = {};
    const solflareProvider = {
      isSolflare: true,
      publicKey: null as {toString(): string} | null,
      connect: vi.fn(async (opts?: unknown) => {
        // Must not force Phantom-only {onlyIfTrusted: false} onto Solflare
        expect(opts).toBeUndefined();
        setTimeout(() => {
          solflareProvider.publicKey = {toString: () => TEST_PUBKEY_B};
          listeners['connect']?.(solflareProvider.publicKey);
        }, 30);
        return true;
      }),
      disconnect: vi.fn(async () => undefined),
      on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
        listeners[event] = cb;
      }),
      off: vi.fn(),
    };

    (window as MutableSolanaWindow).solflare = solflareProvider;
    const wallet = TestBed.inject(WalletService);

    const ok = await wallet.connect('solflare');
    expect(ok).toBe(true);
    expect(wallet.state().providerId).toBe('solflare');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_B);
    expect(wallet.state().connectionType).toBe('extension');
  });

  it('connects Backpack desktop extension cleanly without Phantom-only options', async () => {
    const backpackProvider = {
      isBackpack: true,
      publicKey: null as {toString(): string} | null,
      connect: vi.fn(async (opts?: unknown) => {
        expect(opts).toBeUndefined();
        backpackProvider.publicKey = {toString: () => TEST_PUBKEY_A};
        return {publicKey: backpackProvider.publicKey};
      }),
      disconnect: vi.fn(async () => undefined),
      on: vi.fn(),
      off: vi.fn(),
    };

    (window as MutableSolanaWindow).backpack = {solana: backpackProvider};
    const wallet = TestBed.inject(WalletService);

    const ok = await wallet.connect('backpack');
    expect(ok).toBe(true);
    expect(wallet.state().providerId).toBe('backpack');
    expect(wallet.state().providerName).toBe('Backpack');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
  });

  it('discovers and connects other Solana Wallet Standard wallets dynamically (e.g., Glow)', async () => {
    const glow = createFakeStandardWallet({
      name: 'Glow',
      address: TEST_PUBKEY_B,
    });
    const registry = DEPRECATED_getWallets();
    unregisterCleanups.push(registry.register(glow.wallet));

    const wallet = TestBed.inject(WalletService);
    const glowProvider = wallet.providers().find((p) => p.name === 'Glow');
    expect(glowProvider).toBeDefined();
    expect(glowProvider?.connectionMethod).toBe('wallet-standard');

    const ok = await wallet.connect(glowProvider!.id);
    expect(ok).toBe(true);
    expect(wallet.state().providerName).toBe('Glow');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_B);
    expect(wallet.state().connectionType).toBe('wallet-standard');
  });

  it('marks state as error and remains disconnected when user rejects wallet authorization (4001)', async () => {
    const solflare = createFakeStandardWallet({
      name: 'Solflare',
      onConnect: async () => {
        const err = new Error('User rejected the request.') as Error & {code: number};
        err.code = 4001;
        throw err;
      },
    });
    const registry = DEPRECATED_getWallets();
    unregisterCleanups.push(registry.register(solflare.wallet));

    const wallet = TestBed.inject(WalletService);
    const ok = await wallet.connect('solflare');

    expect(ok).toBe(false);
    expect(wallet.isConnected()).toBe(false);
    expect(wallet.state().status).toBe('error');
    expect(wallet.state().publicKey).toBeNull();
    expect(wallet.state().errorMessage?.toLowerCase()).toContain('declined');
    expect(localStorage.getItem('vm_desktop_wallet_session_v1')).toBeNull();
  });

  it('connects a 0 SOL wallet cleanly even when Helius balance & portfolio endpoints fail, and wipes demo assets', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/solana/balance')) {
        return new Response(JSON.stringify({error: 'Helius RPC temporarily unavailable'}), {
          status: 500,
          headers: {'Content-Type': 'application/json'},
        });
      }
      if (url.includes('/api/solana/portfolio/')) {
        return new Response(JSON.stringify({error: 'Helius RPC upstream 503'}), {
          status: 503,
          headers: {'Content-Type': 'application/json'},
        });
      }
      return new Response('{}', {status: 200});
    });

    const phantomProvider = {
      isPhantom: true,
      publicKey: {toString: () => TEST_PUBKEY_A},
      connect: vi.fn(async () => ({publicKey: {toString: () => TEST_PUBKEY_A}})),
      disconnect: vi.fn(async () => undefined),
    };
    (window as MutableSolanaWindow).phantom = {solana: phantomProvider};

    const wallet = TestBed.inject(WalletService);
    const treasury = TestBed.inject(TreasuryService);

    expect(treasury.mode()).toBe('demo');
    expect(treasury.activeAssets().length).toBeGreaterThan(0);

    const ok = await wallet.connect('phantom');
    expect(ok).toBe(true);

    // Flush signal effects and async fetches
    TestBed.flushEffects();
    await new Promise((r) => setTimeout(r, 20));

    // Wallet stays connected independently of Helius RPC failure!
    expect(wallet.isConnected()).toBe(true);
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
    expect(treasury.mode()).toBe('wallet');
    expect(treasury.activeAssets()).toEqual([]);
    expect(treasury.walletPortfolioError()).toContain('Helius');
  });

  it('shows clear error without fake connection when desktop wallet extension is missing', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
    );
    const wallet = TestBed.inject(WalletService);

    const ok = await wallet.connect('backpack');
    expect(ok).toBe(false);
    expect(wallet.isConnected()).toBe(false);
    expect(wallet.state().status).toBe('error');
    expect(wallet.state().errorMessage).toContain('was not detected');
  });

  it('completes encrypted X25519 Universal Link connect & callback decryption for Phantom, Solflare, and Backpack', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
    );
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const cases: {
      providerId: 'phantom' | 'solflare' | 'backpack';
      expectedHost: string;
      expectedScheme: string;
      encParamKey: string;
    }[] = [
      {
        providerId: 'phantom',
        expectedHost: 'https://phantom.com/ul/v1/connect',
        expectedScheme: 'phantom://v1/connect',
        encParamKey: 'phantom_encryption_public_key',
      },
      {
        providerId: 'solflare',
        expectedHost: 'https://solflare.com/ul/v1/connect',
        expectedScheme: 'solflare://ul/v1/connect',
        encParamKey: 'solflare_encryption_public_key',
      },
      {
        providerId: 'backpack',
        expectedHost: 'https://backpack.app/ul/v1/connect',
        expectedScheme: 'backpack://ul/v1/connect',
        encParamKey: 'backpack_encryption_public_key',
      },
    ];

    for (const c of cases) {
      TestBed.resetTestingModule();
      localStorage.clear();
      sessionStorage.clear();
      window.history.pushState({}, '', '/');
      TestBed.configureTestingModule({});

      const wallet = TestBed.inject(WalletService);
      expect(wallet.isMobileBrowser()).toBe(true);

      const syncConnected = await wallet.connect(c.providerId);
      // Mobile deeplink redirects externally; never prematurely marked connected!
      expect(syncConnected).toBe(false);
      expect(wallet.isConnected()).toBe(false);
      expect(wallet.state().status).toBe('connecting');
      expect(wallet.state().lifecycleStep).toBe('waiting_for_authorization');
      expect(clickSpy).toHaveBeenCalled();

      const deeplink = wallet.state().pendingDeeplinkUrl!;
      const customScheme = wallet.state().pendingCustomSchemeUrl!;
      expect(deeplink.startsWith(c.expectedHost)).toBe(true);
      expect(customScheme.startsWith(c.expectedScheme)).toBe(true);

      const parsedUrl = new URL(deeplink);
      const dappPubKeyB58 = parsedUrl.searchParams.get('dapp_encryption_public_key')!;
      const redirectLink = parsedUrl.searchParams.get('redirect_link')!;
      expect(redirectLink).toBe(`${window.location.origin}/wallet-callback/${c.providerId}`);

      // Simulate native wallet X25519 approval response
      const walletKp = nacl.box.keyPair();
      const nonce = nacl.randomBytes(nacl.box.nonceLength);
      const sharedSecret = nacl.box.before(bs58.decode(dappPubKeyB58), walletKp.secretKey);
      const payload = Uint8Array.from(
        new TextEncoder().encode(
          JSON.stringify({public_key: TEST_PUBKEY_A, session: 'mock-session-token'}),
        ),
      );
      const encrypted = nacl.box.after(payload, nonce, sharedSecret);

      const callbackParams = new URLSearchParams({
        [c.encParamKey]: bs58.encode(walletKp.publicKey),
        nonce: bs58.encode(nonce),
        data: bs58.encode(encrypted),
      });
      window.history.pushState(
        {},
        '',
        `/wallet-callback/${c.providerId}?${callbackParams.toString()}`,
      );

      // Simulate returning to VaultMind callback route
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const callbackWallet = TestBed.inject(WalletService);
      const handled = callbackWallet.processCurrentCallbackUrl(c.providerId);

      expect(handled).toBe(true);
      expect(callbackWallet.isConnected()).toBe(true);
      expect(callbackWallet.state().providerId).toBe(c.providerId);
      expect(callbackWallet.state().publicKey).toBe(TEST_PUBKEY_A);
      expect(callbackWallet.state().connectionType).toBe('mobile-deeplink');
    }
  });

  it('handles mobile deep-link rejection (errorCode=4001) without connecting', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const wallet = TestBed.inject(WalletService);
    await wallet.connect('phantom');
    expect(wallet.state().status).toBe('connecting');

    window.history.pushState(
      {},
      '',
      '/wallet-callback/phantom?errorCode=4001&errorMessage=User%20rejected%20the%20request.',
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const callbackWallet = TestBed.inject(WalletService);

    expect(callbackWallet.isConnected()).toBe(false);
    expect(callbackWallet.state().status).toBe('error');
    expect(callbackWallet.state().errorMessage?.toLowerCase()).toContain('declined');
  });

  it('restores previously connected desktop extension silently on reload and reacts to accountChanged / disconnect', async () => {
    const listeners: Record<string, ((...args: unknown[]) => void) | undefined> = {};

    const phantomProvider = {
      isPhantom: true,
      publicKey: {toString: () => TEST_PUBKEY_A},
      connect: vi.fn(async (opts?: {onlyIfTrusted?: boolean}) => {
        if (opts?.onlyIfTrusted) {
          return {publicKey: {toString: () => TEST_PUBKEY_A}};
        }
        return {publicKey: {toString: () => TEST_PUBKEY_A}};
      }),
      disconnect: vi.fn(async () => undefined),
      on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
        listeners[event] = cb;
      }),
      off: vi.fn(),
    };

    (window as MutableSolanaWindow).phantom = {solana: phantomProvider};
    localStorage.setItem(
      'vm_desktop_wallet_session_v1',
      JSON.stringify({providerId: 'phantom', providerName: 'Phantom'}),
    );

    const wallet = TestBed.inject(WalletService);
    // Allow 200ms restore timer + async connect to resolve
    await new Promise((r) => setTimeout(r, 260));

    expect(wallet.isConnected()).toBe(true);
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
    expect(phantomProvider.connect).toHaveBeenCalledWith({onlyIfTrusted: true});

    // Simulate user switching account in extension popup
    listeners['accountChanged']?.({toString: () => TEST_PUBKEY_B});
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_B);

    // Simulate user revoking/disconnecting from inside extension popup
    listeners['disconnect']?.();
    await new Promise((r) => setTimeout(r, 10));
    expect(wallet.isConnected()).toBe(false);
    expect(wallet.state().publicKey).toBeNull();
  });

  it('restores persisted mobile wallet session safely on page reload', () => {
    localStorage.setItem(
      'vm_mobile_wallet_connected_v2',
      JSON.stringify({
        providerId: 'solflare',
        providerName: 'Solflare',
        connectionType: 'mobile-deeplink',
        publicKey: TEST_PUBKEY_A,
      }),
    );

    const wallet = TestBed.inject(WalletService);
    expect(wallet.isConnected()).toBe(true);
    expect(wallet.state().providerId).toBe('solflare');
    expect(wallet.state().publicKey).toBe(TEST_PUBKEY_A);
    expect(wallet.state().connectionType).toBe('mobile-deeplink');
  });
});
