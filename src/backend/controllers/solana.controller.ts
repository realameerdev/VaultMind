import {NextFunction, Request, Response} from 'express';
import {solanaRpcService} from '../integrations/solana-rpc.service';
import {assertValidSolanaAddress} from '../middleware/auth';
import {portfolioValuationService} from '../services/portfolio-valuation.service';

export async function getWalletPortfolio(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const address = assertValidSolanaAddress(req.params['address']);
    const portfolio = await portfolioValuationService.getWalletPortfolio(address);
    res.json(portfolio);
  } catch (err) {
    next(err);
  }
}

export async function postSolBalance(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const address = assertValidSolanaAddress(req.body?.address);
    const balance = await solanaRpcService.getSolBalance(address);
    res.json({
      address,
      lamports: balance.lamports,
      sol: balance.sol,
      network: 'mainnet-beta',
    });
  } catch (err) {
    next(err);
  }
}
