import {getBackendConfig} from '../config/env';
import {ConfigurationError, UpstreamError} from '../utils/errors';
import {logger} from '../utils/logger';

const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const SPL_TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const DEFAULT_RPC_TIMEOUT_MS = 6500;

export interface RawSplAccount {
  pubkey: string;
  mint: string;
  program: 'spl-token' | 'spl-token-2022';
  amountRaw: string;
  decimals: number;
  uiAmount: number;
}

export interface RpcDiagnosticCheck {
  name: string;
  ok: boolean;
  latencyMs: number;
  detail: string;
}

export interface RpcDiagnosticsReport {
  configured: boolean;
  providerHost: string | null;
  overallOk: boolean;
  checks: RpcDiagnosticCheck[];
  testedAt: string;
}

interface JsonRpcResponse<T> {
  jsonrpc: string;
  id: number | string;
  result?: T;
  error?: {code: number; message: string};
}

export class SolanaRpcService {
  private getRpcEndpoint(): {url: string; host: string} {
    const cfg = getBackendConfig();
    if (!cfg.isRpcConfigured || !cfg.solanaRpcUrl || !cfg.solanaRpcHost) {
      logger.error('solana-rpc', 'Solana RPC is not configured (missing SOLANA_RPC_URL or HELIUS_API_KEY)');
      throw new ConfigurationError(
        'RPC_NOT_CONFIGURED',
        'Wallet balance service is temporarily unavailable. Please try again later.',
      );
    }
    return {url: cfg.solanaRpcUrl, host: cfg.solanaRpcHost};
  }

  private async rpcCall<T>(method: string, params: unknown[], timeoutMs = DEFAULT_RPC_TIMEOUT_MS): Promise<T> {
    const {url, host} = this.getRpcEndpoint();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method,
          params,
        }),
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 403) {
        logger.error('solana-rpc', `RPC authentication failed at ${host}`, {status: response.status, method});
        throw new UpstreamError(
          'RPC_AUTH_FAILED',
          'Wallet balance service is temporarily unavailable. Please try again shortly.',
          502,
        );
      }

      if (response.status === 429) {
        logger.warn('solana-rpc', `RPC rate limit reached at ${host}`, {method});
        throw new UpstreamError(
          'RPC_RATE_LIMITED',
          'Wallet balance lookup is busy right now. Please wait a moment and try again.',
          429,
        );
      }

      if (!response.ok) {
        logger.error('solana-rpc', `RPC HTTP ${response.status} from ${host}`, {method});
        throw new UpstreamError(
          'RPC_HTTP_ERROR',
          'Unable to retrieve wallet balances right now. Please try again shortly.',
          502,
        );
      }

      const payload = (await response.json()) as JsonRpcResponse<T>;
      if (payload.error) {
        logger.error('solana-rpc', `RPC JSON error for ${method}`, {
          code: payload.error.code,
          message: payload.error.message,
        });
        throw new UpstreamError(
          'RPC_JSON_ERROR',
          'Unable to retrieve wallet balances right now. Please try again shortly.',
          502,
        );
      }

      if (payload.result === undefined) {
        logger.error('solana-rpc', `RPC returned empty result for ${method}`);
        throw new UpstreamError(
          'RPC_EMPTY_RESULT',
          'Unable to retrieve wallet balances right now. Please try again shortly.',
          502,
        );
      }

      return payload.result;
    } catch (err) {
      if (err instanceof ConfigurationError || err instanceof UpstreamError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        logger.warn('solana-rpc', `RPC request ${method} timed out after ${timeoutMs}ms`);
        throw new UpstreamError(
          'RPC_TIMEOUT',
          'Wallet balance lookup timed out. Please try again.',
          504,
        );
      }
      const message = err instanceof Error ? err.message : 'Unknown RPC network error';
      logger.error('solana-rpc', `RPC call ${method} failed`, {message});
      throw new UpstreamError(
        'RPC_NETWORK_ERROR',
        'Unable to retrieve wallet balances right now. Please try again shortly.',
        502,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async getHealth(): Promise<string> {
    return this.rpcCall<string>('getHealth', []);
  }

  async getLatestBlockhash(): Promise<{blockhash: string; lastValidBlockHeight: number}> {
    const result = await this.rpcCall<{
      value: {blockhash: string; lastValidBlockHeight: number};
    }>('getLatestBlockhash', [{commitment: 'confirmed'}]);
    return result.value;
  }

  async getSolBalance(address: string): Promise<{lamports: number; sol: number}> {
    const result = await this.rpcCall<{value: number}>('getBalance', [
      address,
      {commitment: 'confirmed'},
    ]);
    const lamports = Number(result.value ?? 0);
    return {
      lamports,
      sol: Number((lamports / 1_000_000_000).toFixed(9)),
    };
  }

  async getSplTokenAccounts(address: string): Promise<RawSplAccount[]> {
    const [legacyAccounts, token2022Accounts] = await Promise.all([
      this.fetchProgramTokenAccounts(address, SPL_TOKEN_PROGRAM_ID, 'spl-token'),
      this.fetchProgramTokenAccounts(address, SPL_TOKEN_2022_PROGRAM_ID, 'spl-token-2022').catch(
        (err) => {
          logger.warn('solana-rpc', 'Token-2022 query failed, continuing with SPL Token v1', {
            reason: err instanceof Error ? err.message : 'unknown',
          });
          return [] as RawSplAccount[];
        },
      ),
    ]);

    return [...legacyAccounts, ...token2022Accounts];
  }

  private async fetchProgramTokenAccounts(
    address: string,
    programId: string,
    program: 'spl-token' | 'spl-token-2022',
  ): Promise<RawSplAccount[]> {
    interface ParsedTokenAccountItem {
      pubkey: string;
      account: {
        data: {
          parsed?: {
            info?: {
              mint?: string;
              tokenAmount?: {
                amount?: string;
                decimals?: number;
                uiAmount?: number | null;
                uiAmountString?: string;
              };
            };
          };
        };
      };
    }

    const result = await this.rpcCall<{value: ParsedTokenAccountItem[]}>(
      'getTokenAccountsByOwner',
      [address, {programId}, {encoding: 'jsonParsed', commitment: 'confirmed'}],
    );

    const accounts: RawSplAccount[] = [];
    for (const item of result.value ?? []) {
      const info = item.account?.data?.parsed?.info;
      const mint = info?.mint;
      const tokenAmount = info?.tokenAmount;
      if (!mint || !tokenAmount) continue;

      const uiAmount =
        typeof tokenAmount.uiAmount === 'number'
          ? tokenAmount.uiAmount
          : Number(tokenAmount.uiAmountString ?? '0');

      if (!Number.isFinite(uiAmount) || uiAmount <= 0) continue;

      accounts.push({
        pubkey: item.pubkey,
        mint,
        program,
        amountRaw: tokenAmount.amount ?? '0',
        decimals: tokenAmount.decimals ?? 0,
        uiAmount,
      });
    }

    return accounts;
  }

  async runDiagnostics(testWallet?: string): Promise<RpcDiagnosticsReport> {
    const cfg = getBackendConfig();
    const checks: RpcDiagnosticCheck[] = [];

    if (!cfg.isRpcConfigured) {
      return {
        configured: false,
        providerHost: cfg.solanaRpcHost,
        overallOk: false,
        checks: [
          {
            name: 'Configuration Check',
            ok: false,
            latencyMs: 0,
            detail:
              'SOLANA_RPC_URL or HELIUS_API_KEY is not set in server environment variables (process.env).',
          },
        ],
        testedAt: new Date().toISOString(),
      };
    }

    // 1. getHealth
    const t1 = Date.now();
    try {
      const health = await this.getHealth();
      checks.push({
        name: 'getHealth',
        ok: health === 'ok',
        latencyMs: Date.now() - t1,
        detail: `Node health: ${health}`,
      });
    } catch (err) {
      checks.push({
        name: 'getHealth',
        ok: false,
        latencyMs: Date.now() - t1,
        detail: err instanceof Error ? err.message : 'getHealth failed',
      });
    }

    // 2. getLatestBlockhash
    const t2 = Date.now();
    try {
      const block = await this.getLatestBlockhash();
      checks.push({
        name: 'getLatestBlockhash',
        ok: Boolean(block.blockhash),
        latencyMs: Date.now() - t2,
        detail: `Latest block height: ${block.lastValidBlockHeight}`,
      });
    } catch (err) {
      checks.push({
        name: 'getLatestBlockhash',
        ok: false,
        latencyMs: Date.now() - t2,
        detail: err instanceof Error ? err.message : 'getLatestBlockhash failed',
      });
    }

    // 3 & 4. Test Wallet Balance & SPL Token Accounts
    const targetWallet = testWallet || '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY';
    const t3 = Date.now();
    try {
      const sol = await this.getSolBalance(targetWallet);
      checks.push({
        name: 'getBalance',
        ok: true,
        latencyMs: Date.now() - t3,
        detail: `Test wallet SOL balance retrieved (${sol.sol} SOL)`,
      });
    } catch (err) {
      checks.push({
        name: 'getBalance',
        ok: false,
        latencyMs: Date.now() - t3,
        detail: err instanceof Error ? err.message : 'getBalance failed',
      });
    }

    const t4 = Date.now();
    try {
      const spl = await this.getSplTokenAccounts(targetWallet);
      checks.push({
        name: 'getTokenAccountsByOwner',
        ok: true,
        latencyMs: Date.now() - t4,
        detail: `SPL non-zero token accounts retrieved (${spl.length} account(s))`,
      });
    } catch (err) {
      checks.push({
        name: 'getTokenAccountsByOwner',
        ok: false,
        latencyMs: Date.now() - t4,
        detail: err instanceof Error ? err.message : 'getTokenAccountsByOwner failed',
      });
    }

    return {
      configured: true,
      providerHost: cfg.solanaRpcHost,
      overallOk: checks.every((c) => c.ok),
      checks,
      testedAt: new Date().toISOString(),
    };
  }
}

export const solanaRpcService = new SolanaRpcService();
