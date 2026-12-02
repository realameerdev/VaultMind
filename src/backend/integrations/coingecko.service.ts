import {getBackendConfig} from '../config/env';
import {UpstreamError} from '../utils/errors';
import {logger} from '../utils/logger';

export interface CoinGeckoAssetPrice {
  usd: number;
  usd_24h_change?: number;
  usd_24h_vol?: number;
  usd_market_cap?: number;
}

export interface CoinGeckoPricesResult {
  source: 'coingecko-live' | 'unavailable';
  cached: boolean;
  updatedAt: string | null;
  prices: Record<string, CoinGeckoAssetPrice> | null;
  error: string | null;
}

export interface HistoricalPricePoint {
  timestamp: number;
  label: string;
  priceUsd: number;
}

export interface CoinGeckoMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  total_volume: number | null;
  high_24h: number | null;
  low_24h: number | null;
  price_change_percentage_24h: number | null;
  circulating_supply: number | null;
  last_updated: string | null;
}

export interface CoinGeckoMarketCoinsResult {
  source: 'coingecko-live' | 'unavailable';
  cached: boolean;
  stale: boolean;
  updatedAt: string | null;
  total: number;
  coins: CoinGeckoMarketCoin[];
  error: string | null;
}

interface CacheEntry<T> {
  fetchedAt: number;
  data: T;
}

const PRICE_TTL_MS = 60_000;
const HISTORY_TTL_MS = 5 * 60_000;
const MARKET_COINS_TTL_MS = 3 * 60_000;
const COINGECKO_TIMEOUT_MS = 8000;
const PAGE_DELAY_MS = 350;

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CoinGeckoService {
  private readonly priceCache = new Map<string, CacheEntry<Record<string, CoinGeckoAssetPrice>>>();
  private readonly historyCache = new Map<string, CacheEntry<HistoricalPricePoint[]>>();
  private readonly inflightPrices = new Map<string, Promise<CoinGeckoPricesResult>>();
  private marketCoinsCache: CacheEntry<CoinGeckoMarketCoin[]> | null = null;
  private inflightMarketCoins: Promise<CoinGeckoMarketCoinsResult> | null = null;

  private getBaseUrlAndHeaders(): {baseUrl: string; headers: Record<string, string>} {
    const cfg = getBackendConfig();
    const headers: Record<string, string> = {Accept: 'application/json'};

    if (cfg.coingeckoPlan === 'pro' && cfg.coingeckoApiKey) {
      headers['x-cg-pro-api-key'] = cfg.coingeckoApiKey;
      return {baseUrl: 'https://pro-api.coingecko.com/api/v3', headers};
    }

    if (cfg.coingeckoPlan === 'demo' && cfg.coingeckoApiKey) {
      headers['x-cg-demo-api-key'] = cfg.coingeckoApiKey;
    }

    return {baseUrl: 'https://api.coingecko.com/api/v3', headers};
  }

  private async fetchCoinGeckoResponse(pathAndQuery: string, timeoutMs: number): Promise<Response> {
    const {baseUrl, headers} = this.getBaseUrlAndHeaders();
    const hasKeyHeader = Boolean(headers['x-cg-pro-api-key'] || headers['x-cg-demo-api-key']);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(`${baseUrl}${pathAndQuery}`, {headers, signal: controller.signal});
      if ((res.status === 400 || res.status === 401 || res.status === 403) && hasKeyHeader) {
        logger.warn('coingecko', `CoinGecko keyed request returned HTTP ${res.status}, falling back to public endpoint`);
        return await fetch(`https://api.coingecko.com/api/v3${pathAndQuery}`, {
          headers: {Accept: 'application/json'},
          signal: controller.signal,
        });
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  }

  async getPrices(coingeckoIds: string[]): Promise<CoinGeckoPricesResult> {
    const normalizedIds = [...new Set(coingeckoIds.map((id) => id.trim().toLowerCase()).filter(Boolean))].sort();
    if (normalizedIds.length === 0) {
      return {
        source: 'coingecko-live',
        cached: true,
        updatedAt: new Date().toISOString(),
        prices: {},
        error: null,
      };
    }

    const cacheKey = normalizedIds.join(',');
    const cached = this.priceCache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.fetchedAt < PRICE_TTL_MS) {
      return {
        source: 'coingecko-live',
        cached: true,
        updatedAt: new Date(cached.fetchedAt).toISOString(),
        prices: cached.data,
        error: null,
      };
    }

    const existingInflight = this.inflightPrices.get(cacheKey);
    if (existingInflight) {
      return existingInflight;
    }

    const fetchPromise = this.fetchPricesFromUpstream(normalizedIds, cacheKey).finally(() => {
      this.inflightPrices.delete(cacheKey);
    });
    this.inflightPrices.set(cacheKey, fetchPromise);
    return fetchPromise;
  }

  private async fetchPricesFromUpstream(
    ids: string[],
    cacheKey: string,
  ): Promise<CoinGeckoPricesResult> {
    const pathAndQuery = `/simple/price?ids=${encodeURIComponent(ids.join(','))}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true`;

    try {
      const res = await this.fetchCoinGeckoResponse(pathAndQuery, COINGECKO_TIMEOUT_MS);
      if (!res.ok) {
        logger.warn('coingecko', `CoinGecko returned HTTP ${res.status}`, {idsCount: ids.length});
        return {
          source: 'unavailable',
          cached: false,
          updatedAt: null,
          prices: null,
          error: 'Live market prices are temporarily unavailable.',
        };
      }

      const data = (await res.json()) as Record<string, CoinGeckoAssetPrice>;
      const now = Date.now();
      this.priceCache.set(cacheKey, {fetchedAt: now, data});

      return {
        source: 'coingecko-live',
        cached: false,
        updatedAt: new Date(now).toISOString(),
        prices: data,
        error: null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error contacting CoinGecko';
      logger.warn('coingecko', 'Price fetch failed', {message});
      return {
        source: 'unavailable',
        cached: false,
        updatedAt: null,
        prices: null,
        error: 'Live market prices are temporarily unavailable.',
      };
    }
  }

  async getMarketCoins(requestedCount = 500, forceRefresh = false): Promise<CoinGeckoMarketCoinsResult> {
    const targetCount = Math.min(Math.max(Math.round(requestedCount), 50), 750);
    const now = Date.now();

    if (
      !forceRefresh &&
      this.marketCoinsCache &&
      this.marketCoinsCache.data.length >= targetCount &&
      now - this.marketCoinsCache.fetchedAt < MARKET_COINS_TTL_MS
    ) {
      const slice = this.marketCoinsCache.data.slice(0, targetCount);
      return {
        source: 'coingecko-live',
        cached: true,
        stale: false,
        updatedAt: new Date(this.marketCoinsCache.fetchedAt).toISOString(),
        total: slice.length,
        coins: slice,
        error: null,
      };
    }

    if (this.inflightMarketCoins) {
      const result = await this.inflightMarketCoins;
      if (result.coins.length > targetCount) {
        return {
          ...result,
          total: targetCount,
          coins: result.coins.slice(0, targetCount),
        };
      }
      return result;
    }

    const fetchPromise = this.fetchMarketCoinsFromUpstream(targetCount).finally(() => {
      this.inflightMarketCoins = null;
    });
    this.inflightMarketCoins = fetchPromise;
    return fetchPromise;
  }

  private async fetchMarketCoinsFromUpstream(
    targetCount: number,
  ): Promise<CoinGeckoMarketCoinsResult> {
    const totalPages = Math.ceil(targetCount / 250);
    const seenIds = new Set<string>();
    const combined: CoinGeckoMarketCoin[] = [];

    try {
      for (let page = 1; page <= totalPages; page++) {
        if (page > 1) {
          await delayMs(PAGE_DELAY_MS);
        }

        const pathAndQuery = `/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${page}&sparkline=false&price_change_percentage=24h`;
        const res = await this.fetchCoinGeckoResponse(pathAndQuery, COINGECKO_TIMEOUT_MS);
        if (!res.ok) {
          throw new Error(`CoinGecko /coins/markets page ${page} returned HTTP ${res.status}`);
        }
          const pageCoins = (await res.json()) as CoinGeckoMarketCoin[];
          for (const coin of pageCoins) {
            if (coin && coin.id && !seenIds.has(coin.id)) {
              seenIds.add(coin.id);
              combined.push({
                id: coin.id,
                symbol: coin.symbol ?? '',
                name: coin.name ?? coin.id,
                image: coin.image ?? '',
                current_price: typeof coin.current_price === 'number' ? coin.current_price : null,
                market_cap: typeof coin.market_cap === 'number' ? coin.market_cap : null,
                market_cap_rank:
                  typeof coin.market_cap_rank === 'number' ? coin.market_cap_rank : combined.length + 1,
                total_volume: typeof coin.total_volume === 'number' ? coin.total_volume : null,
                high_24h: typeof coin.high_24h === 'number' ? coin.high_24h : null,
                low_24h: typeof coin.low_24h === 'number' ? coin.low_24h : null,
                price_change_percentage_24h:
                  typeof coin.price_change_percentage_24h === 'number'
                    ? coin.price_change_percentage_24h
                    : null,
                circulating_supply:
                  typeof coin.circulating_supply === 'number' ? coin.circulating_supply : null,
                last_updated: coin.last_updated ?? null,
              });
            }
          }
      }

      const now = Date.now();
      this.marketCoinsCache = {fetchedAt: now, data: combined};
      const slice = combined.slice(0, targetCount);

      return {
        source: 'coingecko-live',
        cached: false,
        stale: false,
        updatedAt: new Date(now).toISOString(),
        total: slice.length,
        coins: slice,
        error: null,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach CoinGecko market API';
      logger.warn('coingecko', 'Market coins fetch failed', {message});

      if (this.marketCoinsCache && this.marketCoinsCache.data.length > 0) {
        const slice = this.marketCoinsCache.data.slice(0, targetCount);
        return {
          source: 'coingecko-live',
          cached: true,
          stale: true,
          updatedAt: new Date(this.marketCoinsCache.fetchedAt).toISOString(),
          total: slice.length,
          coins: slice,
          error: 'Showing recent market prices while live updates refresh.',
        };
      }

      return {
        source: 'unavailable',
        cached: false,
        stale: false,
        updatedAt: null,
        total: 0,
        coins: [],
        error: 'Live market prices are temporarily unavailable. Please try again shortly.',
      };
    }
  }

  async getHistoricalPrices(
    coingeckoId: string,
    days: 7 | 30 | 90 | 365,
  ): Promise<{source: 'coingecko-live'; cached: boolean; points: HistoricalPricePoint[]}> {
    const cleanId = coingeckoId.trim().toLowerCase();
    const cacheKey = `${cleanId}:${days}`;
    const cached = this.historyCache.get(cacheKey);
    const now = Date.now();

    if (cached && now - cached.fetchedAt < HISTORY_TTL_MS) {
      return {
        source: 'coingecko-live',
        cached: true,
        points: cached.data,
      };
    }

    try {
      const res = await this.fetchCoinGeckoResponse(
        `/coins/${encodeURIComponent(cleanId)}/market_chart?vs_currency=usd&days=${days}`,
        COINGECKO_TIMEOUT_MS,
      );
      if (!res.ok) {
        logger.warn('coingecko', `CoinGecko historical chart returned HTTP ${res.status}`, {cleanId, days});
        throw new UpstreamError(
          'COINGECKO_HISTORY_ERROR',
          'Historical price chart is temporarily unavailable. Please try again shortly.',
          502,
        );
      }

      const payload = (await res.json()) as {prices?: [number, number][]};
      const rawPoints = payload.prices ?? [];
      const stride = Math.max(1, Math.floor(rawPoints.length / 24));
      const sampled = rawPoints.filter((_, idx) => idx % stride === 0 || idx === rawPoints.length - 1);

      const points: HistoricalPricePoint[] = sampled.map(([ts, price]) => ({
        timestamp: ts,
        label: new Date(ts).toLocaleDateString('en-US', {month: 'short', day: 'numeric'}),
        priceUsd: Number(price.toFixed(4)),
      }));

      this.historyCache.set(cacheKey, {fetchedAt: now, data: points});
      return {
        source: 'coingecko-live',
        cached: false,
        points,
      };
    } catch (err) {
      if (err instanceof UpstreamError) throw err;
      logger.warn('coingecko', 'Historical prices fetch failed', {
        message: err instanceof Error ? err.message : 'unknown',
      });
      throw new UpstreamError(
        'COINGECKO_NETWORK_ERROR',
        'Historical price chart is temporarily unavailable. Please try again shortly.',
        502,
      );
    }
  }
}

export const coingeckoService = new CoinGeckoService();
