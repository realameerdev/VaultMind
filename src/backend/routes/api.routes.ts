import {Router} from 'express';
import {analyzeTreasury} from '../controllers/ai.controller';
import {getHealthStatus, getSolanaDiagnostics} from '../controllers/health.controller';
import {getMarketCoins, getMarketHistory, getMarketPrices} from '../controllers/market.controller';
import {getWalletPortfolio, postSolBalance} from '../controllers/solana.controller';
import {optionalAuthContext} from '../middleware/auth';
import {createRateLimiter} from '../middleware/rate-limit';
import {errorHandler} from '../utils/errors';

export const apiRouter = Router();

const standardLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'api-standard',
});

const aiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: 'api-ai',
});

apiRouter.use(optionalAuthContext);

// Health & RPC Diagnostics
apiRouter.get('/health', getHealthStatus);
apiRouter.get('/solana/diagnostics', standardLimiter, getSolanaDiagnostics);

// Solana On-Chain Portfolio & Balance
apiRouter.get('/solana/portfolio/:address', standardLimiter, getWalletPortfolio);
apiRouter.post('/solana/balance', standardLimiter, postSolBalance);

// CoinGecko Market Data
apiRouter.get('/market/prices', standardLimiter, getMarketPrices);
apiRouter.get('/market/coins', standardLimiter, getMarketCoins);
apiRouter.get('/market/history/:coingeckoId', standardLimiter, getMarketHistory);

// Server-side AI Treasury Intelligence
apiRouter.post('/ai/analyze', aiLimiter, analyzeTreasury);

// Global API Error Handler
apiRouter.use(errorHandler);
