import {NextFunction, Request, Response} from 'express';
import {coingeckoService} from '../integrations/coingecko.service';
import {ValidationError} from '../utils/errors';

const DEFAULT_IDS = ['solana', 'usd-coin', 'bitcoin', 'ethereum'];
const VALID_DAYS = new Set([7, 30, 90, 365]);

export async function getMarketPrices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawIds = req.query['ids'];
    let ids = DEFAULT_IDS;

    if (typeof rawIds === 'string' && rawIds.trim().length > 0) {
      ids = rawIds
        .split(',')
        .map((id) => id.trim().toLowerCase())
        .filter((id) => /^[a-z0-9-]+$/.test(id))
        .slice(0, 20);
      if (ids.length === 0) {
        throw new ValidationError('Provide valid CoinGecko asset IDs.');
      }
    }

    const result = await coingeckoService.getPrices(ids);
    if (result.source === 'unavailable') {
      res.status(502).json(result);
      return;
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMarketCoins(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawLimit = Number(req.query['limit'] ?? 500);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 50), 750) : 500;
    const forceRefresh = req.query['refresh'] === 'true';

    const result = await coingeckoService.getMarketCoins(limit, forceRefresh);
    if (result.source === 'unavailable') {
      res.status(502).json(result);
      return;
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMarketHistory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const coingeckoId = String(req.params['coingeckoId'] ?? '').trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(coingeckoId)) {
      throw new ValidationError('Invalid CoinGecko asset identifier.');
    }

    const rawDays = Number(req.query['days'] ?? 30);
    const days = VALID_DAYS.has(rawDays) ? (rawDays as 7 | 30 | 90 | 365) : 30;

    const history = await coingeckoService.getHistoricalPrices(coingeckoId, days);
    res.json(history);
  } catch (err) {
    next(err);
  }
}
