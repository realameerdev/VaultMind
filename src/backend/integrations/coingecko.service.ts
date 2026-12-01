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

interface CacheEntry<T> {
  fetchedAt: number;
  data: T;
}

const PRICE_TTL_MS = 60_000;
const HISTORY_TTL_MS = 5 * 60_000;
const COINGECKO_TIMEOUT_MS = 6000;

export class CoinGeckoService {
  private readonly priceCache = new Map<string, CacheEntry<Record<string, CoinGeckoAssetPrice>>>();
  private readonly historyCache = new Map<string, CacheEntry<HistoricalPricePoint[]>>();
  private readonly inflightPrices = new Map<string, Promise<CoinGeckoPricesResult>>();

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
    const {baseUrl, headers} = this.getBaseUrlAndHeaders();
    const url = `${baseUrl}/simple/price?ids=${encodeURIComponent(ids.join(','))}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COINGECKO_TIMEOUT_MS);

    try {
      const res = await fetch(url, {headers, signal: controller.signal});
      if (!res.ok) {
        const msg = `CoinGecko returned HTTP ${res.status}`;
        logger.warn('coingecko', msg, {idsCount: ids.length});
        return {
          source: 'unavailable',
          cached: false,
          updatedAt: null,
          prices: null,
          error: msg,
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
        error: message,
      };
    } finally {
      clearTimeout(timer);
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

    const {baseUrl, headers} = this.getBaseUrlAndHeaders();
    const url = `${baseUrl}/coins/${encodeURIComponent(cleanId)}/market_chart?vs_currency=usd&days=${days}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COINGECKO_TIMEOUT_MS);

    try {
      const res = await fetch(url, {headers, signal: controller.signal});
      if (!res.ok) {
        throw new UpstreamError(
          'COINGECKO_HISTORY_ERROR',
          `CoinGecko historical chart returned HTTP ${res.status}`,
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
      throw new UpstreamError(
        'COINGECKO_NETWORK_ERROR',
        err instanceof Error ? err.message : 'Unable to fetch historical prices from CoinGecko',
        502,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

export const coingeckoService = new CoinGeckoService();
