import {NextFunction, Request, Response} from 'express';
import {solanaRpcService} from '../integrations/solana-rpc.service';
import {assertValidSolanaAddress} from '../middleware/auth';

export function getHealthStatus(_req: Request, res: Response): void {
  res.json({
    ok: true,
    service: 'vaultmind-api',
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
