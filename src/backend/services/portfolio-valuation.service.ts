import {coingeckoService} from '../integrations/coingecko.service';
import {solanaRpcService} from '../integrations/solana-rpc.service';
import {VERIFIED_SOLANA_MINTS} from '../integrations/token-registry';

export interface ValuedPortfolioAsset {
  id: string;
  mintAddress: string;
  symbol: string;
  name: string;
  chain: string;
  balance: number;
  decimals: number;
  priceUsd: number | null;
  valueUsd: number | null;
  allocationPct: number;
  change24hPct: number | null;
  volatility: 'Minimal' | 'Medium' | 'High';
  color: string;
  coingeckoId: string | null;
  pricingAvailable: boolean;
  verifiedToken: boolean;
}

export interface WalletPortfolioSummary {
  address: string;
  network: 'mainnet-beta';
  retrievedAt: string;
  totalValueUsd: number | null;
  weighted24hChangePct: number | null;
  stablecoinReservePct: number;
  pricedAssetCount: number;
  unpricedAssetCount: number;
  marketDataSource: 'coingecko-live' | 'unavailable';
  marketDataUpdatedAt: string | null;
  marketDataError: string | null;
  assets: ValuedPortfolioAsset[];
}

const UNKNOWN_TOKEN_COLORS = ['#94A3B8', '#64748B', '#475569'];

export class PortfolioValuationService {
  async getWalletPortfolio(address: string): Promise<WalletPortfolioSummary> {
    const [solBalance, splAccounts] = await Promise.all([
      solanaRpcService.getSolBalance(address),
      solanaRpcService.getSplTokenAccounts(address),
    ]);

    // Aggregate SPL balances by mint address
    const splByMint = new Map<string, {amount: number; decimals: number; program: string}>();
    for (const acct of splAccounts) {
      const existing = splByMint.get(acct.mint);
      if (existing) {
        existing.amount += acct.uiAmount;
      } else {
        splByMint.set(acct.mint, {
          amount: acct.uiAmount,
          decimals: acct.decimals,
          program: acct.program === 'spl-token-2022' ? 'Solana Token-2022' : 'Solana SPL',
        });
      }
    }

    // Collect verified CoinGecko IDs to fetch in a single batched call
    const coingeckoIds = new Set<string>(['solana']);
    for (const mint of splByMint.keys()) {
      const meta = VERIFIED_SOLANA_MINTS[mint];
      if (meta) {
        coingeckoIds.add(meta.coingeckoId);
      }
    }

    const market = await coingeckoService.getPrices([...coingeckoIds]);
    const prices = market.prices;

    const rawAssets: Omit<ValuedPortfolioAsset, 'allocationPct'>[] = [];

    // 1. Native SOL entry
    const solMeta = VERIFIED_SOLANA_MINTS['SOL_NATIVE'];
    const solPriceEntry = prices?.['solana'];
    const solPrice = typeof solPriceEntry?.usd === 'number' ? solPriceEntry.usd : null;
    rawAssets.push({
      id: 'solana-native',
      mintAddress: solMeta.mint,
      symbol: 'SOL',
      name: 'Solana',
      chain: 'Solana Native',
      balance: solBalance.sol,
      decimals: 9,
      priceUsd: solPrice,
      valueUsd: solPrice !== null ? Number((solBalance.sol * solPrice).toFixed(2)) : null,
      change24hPct:
        typeof solPriceEntry?.usd_24h_change === 'number'
          ? Number(solPriceEntry.usd_24h_change.toFixed(2))
          : null,
      volatility: 'High',
      color: solMeta.color,
      coingeckoId: 'solana',
      pricingAvailable: solPrice !== null,
      verifiedToken: true,
    });

    // 2. SPL Tokens
    let unknownIdx = 0;
    for (const [mint, info] of splByMint.entries()) {
      const meta = VERIFIED_SOLANA_MINTS[mint];
      if (meta) {
        const priceEntry = prices?.[meta.coingeckoId];
        const priceUsd = typeof priceEntry?.usd === 'number' ? priceEntry.usd : null;
        rawAssets.push({
          id: `spl-${mint}`,
          mintAddress: mint,
          symbol: meta.symbol,
          name: meta.name,
          chain: info.program,
          balance: Number(info.amount.toFixed(6)),
          decimals: info.decimals,
          priceUsd,
          valueUsd: priceUsd !== null ? Number((info.amount * priceUsd).toFixed(2)) : null,
          change24hPct:
            typeof priceEntry?.usd_24h_change === 'number'
              ? Number(priceEntry.usd_24h_change.toFixed(2))
              : null,
          volatility: meta.volatility,
          color: meta.color,
          coingeckoId: meta.coingeckoId,
          pricingAvailable: priceUsd !== null,
          verifiedToken: true,
        });
      } else {
        const shortMint = `${mint.slice(0, 4)}...${mint.slice(-4)}`;
        rawAssets.push({
          id: `spl-${mint}`,
          mintAddress: mint,
          symbol: shortMint,
          name: `Unverified SPL (${shortMint})`,
          chain: info.program,
          balance: Number(info.amount.toFixed(6)),
          decimals: info.decimals,
          priceUsd: null,
          valueUsd: null,
          change24hPct: null,
          volatility: 'High',
          color: UNKNOWN_TOKEN_COLORS[unknownIdx++ % UNKNOWN_TOKEN_COLORS.length],
          coingeckoId: null,
          pricingAvailable: false,
          verifiedToken: false,
        });
      }
    }

    const pricedAssets = rawAssets.filter((a) => a.valueUsd !== null);
    const totalValueUsd =
      pricedAssets.length > 0
        ? Number(pricedAssets.reduce((sum, a) => sum + (a.valueUsd ?? 0), 0).toFixed(2))
        : null;

    const assets: ValuedPortfolioAsset[] = rawAssets
      .map((a) => ({
        ...a,
        allocationPct:
          totalValueUsd && totalValueUsd > 0 && a.valueUsd !== null
            ? Number(((a.valueUsd / totalValueUsd) * 100).toFixed(2))
            : 0,
      }))
      .sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));

    let weighted24hChangePct: number | null = null;
    if (totalValueUsd && totalValueUsd > 0) {
      let weightedSum = 0;
      let coveredValue = 0;
      for (const a of assets) {
        if (a.valueUsd !== null && a.change24hPct !== null) {
          weightedSum += a.valueUsd * a.change24hPct;
          coveredValue += a.valueUsd;
        }
      }
      if (coveredValue > 0) {
        weighted24hChangePct = Number((weightedSum / coveredValue).toFixed(2));
      }
    }

    const stablecoinUsd = assets
      .filter((a) => (a.symbol === 'USDC' || a.symbol === 'USDT') && a.valueUsd !== null)
      .reduce((sum, a) => sum + (a.valueUsd ?? 0), 0);
    const stablecoinReservePct =
      totalValueUsd && totalValueUsd > 0
        ? Number(((stablecoinUsd / totalValueUsd) * 100).toFixed(2))
        : 0;

    return {
      address,
      network: 'mainnet-beta',
      retrievedAt: new Date().toISOString(),
      totalValueUsd,
      weighted24hChangePct,
      stablecoinReservePct,
      pricedAssetCount: pricedAssets.length,
      unpricedAssetCount: rawAssets.length - pricedAssets.length,
      marketDataSource: market.source,
      marketDataUpdatedAt: market.updatedAt,
      marketDataError: market.error,
      assets,
    };
  }
}

export const portfolioValuationService = new PortfolioValuationService();
