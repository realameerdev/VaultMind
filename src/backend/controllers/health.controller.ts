import {NextFunction, Request, Response} from 'express';
import {getBackendConfig} from '../config/env';
import {solanaRpcService} from '../integrations/solana-rpc.service';
import {assertValidSolanaAddress} from '../middleware/auth';

export function getHealthStatus(_req: Request, res: Response): void {
  const cfg = getBackendConfig();
  res.json({
    ok: true,
    service: 'vaultmind-api',
    integrations: {
      solanaRpcConfigured: cfg.isRpcConfigured,
      solanaRpcHost: cfg.solanaRpcHost,
      aiConfigured: Boolean(cfg.geminiApiKey),
      coingeckoPlan: cfg.coingeckoPlan,
    },
    timestamp: new Date().toISOString(),
  });
}

export async function getSolanaDiagnostics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawWallet = req.query['wallet'];
    const testWallet =
      typeof rawWallet === 'string' && rawWallet.trim().length > 0
        ? assertValidSolanaAddress(rawWallet)
        : undefined;

    const report = await solanaRpcService.runDiagnostics(testWallet);
    const status = !report.configured ? 503 : report.overallOk ? 200 : 502;
    res.status(status).json(report);
  } catch (err) {
    next(err);
  }
}
