export interface BackendConfig {
  port: number;
  geminiApiKey: string | null;
  solanaRpcUrl: string | null;
  solanaRpcHost: string | null;
  heliusApiKey: string | null;
  coingeckoApiKey: string | null;
  coingeckoPlan: 'demo' | 'pro' | 'public';
  isRpcConfigured: boolean;
}

function cleanEnv(name: string): string | null {
  const raw = process.env[name];
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  if (!trimmed || trimmed.startsWith('MY_')) return null;
  return trimmed;
}

export function getBackendConfig(): BackendConfig {
  const heliusApiKey = cleanEnv('HELIUS_API_KEY');
  const explicitRpcUrl = cleanEnv('SOLANA_RPC_URL');

  let solanaRpcUrl: string | null = explicitRpcUrl;
  if (!solanaRpcUrl && heliusApiKey) {
    solanaRpcUrl = `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(heliusApiKey)}`;
  }

  let solanaRpcHost: string | null = null;
  if (solanaRpcUrl) {
    try {
      solanaRpcHost = new URL(solanaRpcUrl).host;
    } catch {
      solanaRpcHost = 'invalid-url';
    }
  }

  const coingeckoApiKey = cleanEnv('COINGECKO_API_KEY');
  const rawPlan = cleanEnv('COINGECKO_API_PLAN');
  const coingeckoPlan: 'demo' | 'pro' | 'public' =
    coingeckoApiKey && rawPlan === 'pro'
      ? 'pro'
      : coingeckoApiKey
        ? 'demo'
        : 'public';

  return {
    port: Number(process.env['PORT'] || 4000),
    geminiApiKey: cleanEnv('GEMINI_API_KEY'),
    solanaRpcUrl,
    solanaRpcHost,
    heliusApiKey,
    coingeckoApiKey,
    coingeckoPlan,
    isRpcConfigured: Boolean(solanaRpcUrl && solanaRpcHost !== 'invalid-url'),
  };
}

export function redactSecrets(input: string): string {
  if (!input) return input;
  let output = input
    .replace(/([?&]api-key=)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(x-cg-(?:demo|pro)-api-key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi, '$1[REDACTED]');

  const cfg = getBackendConfig();
  for (const secret of [cfg.heliusApiKey, cfg.geminiApiKey, cfg.coingeckoApiKey]) {
    if (secret && secret.length > 6) {
      output = output.split(secret).join('[REDACTED]');
    }
  }
  return output;
}
