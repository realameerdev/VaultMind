import {isPlatformBrowser} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {MarketCoin, MarketCoinsResponse} from '../../core/models/treasury.models';
import {ScrollReveal} from '../directives/scroll-reveal';

type MarketFilter = 'all' | 'top100' | 'gainers' | 'losers' | 'solana';
type SortField = 'rank' | 'price' | 'change' | 'volume' | 'market_cap';

const SOLANA_ECOSYSTEM_IDS = new Set([
  'solana',
  'usd-coin',
  'tether',
  'jupiter-exchange-solana',
  'pyth-network',
  'jito-governance-token',
  'bonk',
  'dogwifcoin',
  'raydium',
  'render-token',
  'helium',
  'orca',
  'marinade',
  'tensor',
  'kamino',
  'io',
  'grass',
  'popcat',
  'cat-in-a-dogs-world',
  'wormhole',
  'drift-protocol',
  'stepn',
  'pudgy-penguins',
  'official-trump',
  'fartcoin',
  'metaplex',
  'jito-staked-sol',
  'marinade-staked-sol',
]);

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-market-explorer',
  imports: [MatIconModule, ReactiveFormsModule, ScrollReveal],
  template: `
    <div class="space-y-6">
      <!-- Top Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            Live Crypto Market Prices
          </h1>
          <p class="text-sm text-[#94A3B8] mt-1">
            Live USD spot prices, 24h performance, market cap, and trading volume across 500+ cryptocurrencies.
          </p>
        </div>

        <button
          type="button"
          [disabled]="isLoading()"
          (click)="loadCoins(true)"
          class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors disabled:opacity-50 shrink-0"
        >
          <mat-icon
            class="!text-[17px] !w-[17px] !h-[17px] text-[#10B981]"
            [class.animate-spin]="isLoading()"
          >
            sync
          </mat-icon>
          <span>{{ isLoading() ? 'Syncing 500+ Assets...' : 'Refresh Live Prices' }}</span>
        </button>
      </div>

      <!-- Market Summary KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div
          appScrollReveal
          [revealDelay]="0"
          class="p-4 sm:p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1"
        >
          <div class="text-xs text-[#94A3B8]">Tracked Cryptocurrencies</div>
          <div class="text-xl sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {{ coins().length > 0 ? coins().length : '500+' }}
          </div>
          <div class="text-[11px] text-[#10B981]">Top 500 by Market Cap</div>
        </div>

        <div
          appScrollReveal
          [revealDelay]="65"
          class="p-4 sm:p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1"
        >
          <div class="text-xs text-[#94A3B8]">24h Market Breadth</div>
          <div class="text-xl sm:text-2xl font-bold font-mono-tabular flex items-baseline gap-2">
            <span class="text-[#10B981]">{{ gainersCount() }}</span>
            <span class="text-xs text-[#64748B]">/</span>
            <span class="text-[#F87171]">{{ losersCount() }}</span>
          </div>
          <div class="text-[11px] text-[#94A3B8]">Gainers vs. Losers (24h)</div>
        </div>

        <div
          appScrollReveal
          [revealDelay]="130"
          class="p-4 sm:p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1"
        >
          <div class="text-xs text-[#94A3B8]">Solana (SOL) Spot</div>
          <div class="text-xl sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            @if (solanaCoin(); as sol) {
              &#36;{{ formatPrice(sol.current_price) }}
            } @else {
              —
            }
          </div>
          @if (solanaCoin(); as sol) {
            <div
              class="text-[11px] font-mono-tabular font-semibold"
              [class]="(sol.price_change_percentage_24h ?? 0) >= 0 ? 'text-[#10B981]' : 'text-[#F87171]'"
            >
              {{ formatChange(sol.price_change_percentage_24h) }} (24h)
            </div>
          } @else {
            <div class="text-[11px] text-[#64748B]">Loading...</div>
          }
        </div>

        <div
          appScrollReveal
          [revealDelay]="195"
          class="p-4 sm:p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-1"
        >
          <div class="text-xs text-[#94A3B8]">Top 24h Gainer</div>
          <div class="text-xl sm:text-2xl font-bold text-[#F8FAFC] font-mono-tabular uppercase truncate">
            @if (topGainer(); as gainer) {
              {{ gainer.symbol }}
            } @else {
              —
            }
          </div>
          @if (topGainer(); as gainer) {
            <div class="text-[11px] font-mono-tabular font-semibold text-[#10B981]">
              {{ formatChange(gainer.price_change_percentage_24h) }} (24h)
            </div>
          } @else {
            <div class="text-[11px] text-[#64748B]">Loading...</div>
          }
        </div>
      </div>

      @if (errorMessage()) {
        <div
          class="p-4 rounded-2xl bg-[#142238] border border-[#F59E0B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div class="flex items-start gap-2.5 text-[#F8FAFC]">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#F59E0B] shrink-0">warning</mat-icon>
            <div>
              <div class="font-semibold text-[#F59E0B]">Market Prices Notice</div>
              <p class="text-[#94A3B8] mt-0.5">{{ errorMessage() }}</p>
            </div>
          </div>
          <button
            type="button"
            (click)="loadCoins(true)"
            class="px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      }

      <!-- Filter, Search & Sort Controls -->
      <div
        appScrollReveal
        [revealDelay]="50"
        class="p-4 sm:p-5 rounded-[20px] bg-[#101D30] border border-slate-400/15 space-y-4"
      >
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <!-- Search -->
          <div class="relative flex-1 min-w-0">
            <mat-icon
              class="!text-[18px] !w-[18px] !h-[18px] text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              search
            </mat-icon>
            <input
              type="text"
              [formControl]="searchControl"
              placeholder="Search 500+ coins by name, ticker (BTC, SOL, JUP), or rank..."
              aria-label="Search cryptocurrencies"
              class="w-full pl-10 pr-9 py-2.5 min-h-[44px] rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] placeholder-[#64748B]"
            />
            @if (searchQuery()) {
              <button
                type="button"
                (click)="clearSearch()"
                aria-label="Clear search"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">close</mat-icon>
              </button>
            }
          </div>

          <!-- Sort & Page Size -->
          <div class="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0">
            <label class="sr-only" for="mkt-sort">Sort cryptocurrencies by</label>
            <select
              id="mkt-sort"
              [formControl]="sortControl"
              class="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-xs font-medium text-[#F8FAFC]"
            >
              <option value="rank">Sort: Market Cap Rank</option>
              <option value="price">Sort: Highest Price</option>
              <option value="change">Sort: Top 24h Gainers</option>
              <option value="volume">Sort: 24h Volume</option>
            </select>

            <label class="sr-only" for="mkt-size">Rows per page</label>
            <select
              id="mkt-size"
              [formControl]="pageSizeControl"
              class="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-xs font-medium text-[#F8FAFC]"
            >
              <option [value]="25">25 / page</option>
              <option [value]="50">50 / page</option>
              <option [value]="100">100 / page</option>
            </select>
          </div>
        </div>

        <!-- Category Segmented Bar -->
        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div class="flex flex-wrap items-center gap-2">
            @for (tab of filterTabs; track tab.id) {
              <button
                type="button"
                (click)="setFilter(tab.id)"
                class="px-3.5 py-2 min-h-[38px] rounded-xl border text-xs font-semibold transition-colors"
                [class]="
                  activeFilter() === tab.id
                    ? 'bg-[#142238] border-[#10B981]/45 text-[#10B981]'
                    : 'bg-[#0B1728] border-slate-400/15 text-[#94A3B8] hover:text-[#F8FAFC]'
                "
              >
                {{ tab.label }}
              </button>
            }
          </div>

          <div class="text-xs text-[#94A3B8] font-mono-tabular">
            Showing {{ rangeStart() }}–{{ rangeEnd() }} of {{ filteredCoins().length }}
          </div>
        </div>
      </div>

      <!-- Market List Container -->
      <div class="rounded-[20px] bg-[#101D30] border border-slate-400/15 overflow-hidden">
        @if (isLoading() && coins().length === 0) {
          <div class="p-6 space-y-3">
            @for (row of skeletonRows; track row) {
              <div class="h-14 rounded-xl bg-[#0B1728] animate-pulse border border-slate-400/10"></div>
            }
          </div>
        } @else if (pagedCoins().length === 0) {
          <div class="py-14 px-6 text-center space-y-3">
            <mat-icon class="!text-[32px] !w-[32px] !h-[32px] text-[#64748B]">search_off</mat-icon>
            <div class="text-sm font-semibold text-[#F8FAFC]">No cryptocurrencies match this filter</div>
            <p class="text-xs text-[#94A3B8]">
              Try clearing your search query or switching back to all 500 tracked assets.
            </p>
            <button
              type="button"
              (click)="resetFilters()"
              class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC]"
            >
              Reset Filters
            </button>
          </div>
        } @else {
          <!-- Mobile Card View (< md) -->
          <div class="md:hidden divide-y divide-slate-400/10">
            @for (coin of pagedCoins(); track coin.id) {
              <div class="p-4 space-y-2.5 hover:bg-[#142238]/50 transition-colors">
                <div class="flex items-center justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="text-xs font-mono-tabular text-[#64748B] w-7 shrink-0">
                      #{{ coin.market_cap_rank ?? '—' }}
                    </span>
                    @if (coin.image && !hasFailedImage(coin.id)) {
                      <img
                        [src]="coin.image"
                        [alt]="coin.name + ' icon'"
                        referrerpolicy="no-referrer"
                        loading="lazy"
                        (error)="markImageFailed(coin.id)"
                        class="w-8 h-8 rounded-full bg-[#0B1728] object-contain shrink-0"
                      />
                    } @else {
                      <span
                        class="w-8 h-8 rounded-full bg-[#142238] border border-slate-400/20 flex items-center justify-center text-[11px] font-bold text-[#10B981] uppercase shrink-0"
                      >
                        {{ coin.symbol.slice(0, 3) }}
                      </span>
                    }
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-[#F8FAFC] truncate">{{ coin.name }}</div>
                      <div class="text-xs text-[#94A3B8] uppercase font-mono-tabular">
                        {{ coin.symbol }}
                      </div>
                    </div>
                  </div>

                  <div class="text-right shrink-0">
                    <div class="text-sm font-bold text-[#F8FAFC] font-mono-tabular">
                      &#36;{{ formatPrice(coin.current_price) }}
                    </div>
                    <div
                      class="inline-flex items-center justify-end gap-0.5 text-xs font-mono-tabular font-semibold"
                      [class]="
                        coin.price_change_percentage_24h === null
                          ? 'text-[#64748B]'
                          : coin.price_change_percentage_24h >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F87171]'
                      "
                    >
                      @if (coin.price_change_percentage_24h !== null) {
                        <mat-icon class="!text-[14px] !w-[14px] !h-[14px]">
                          {{ coin.price_change_percentage_24h >= 0 ? 'arrow_drop_up' : 'arrow_drop_down' }}
                        </mat-icon>
                      }
                      <span>{{ formatChange(coin.price_change_percentage_24h) }}</span>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2 pt-1.5 text-[11px] text-[#94A3B8] font-mono-tabular">
                  <div class="px-2.5 py-1.5 rounded-lg bg-[#0B1728]">
                    <span class="text-[#64748B] block font-sans">Market Cap</span>
                    <span class="text-[#F8FAFC]">{{ formatCompactUsd(coin.market_cap) }}</span>
                  </div>
                  <div class="px-2.5 py-1.5 rounded-lg bg-[#0B1728] text-right">
                    <span class="text-[#64748B] block font-sans">24h Volume</span>
                    <span class="text-[#F8FAFC]">{{ formatCompactUsd(coin.total_volume) }}</span>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Desktop / Tablet Table View (>= md) -->
          <div class="hidden md:block overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-400/15 bg-[#0B1728]/70 text-xs text-[#64748B]">
                  <th class="py-3.5 px-5 font-medium w-16">#</th>
                  <th class="py-3.5 px-5 font-medium">Asset</th>
                  <th class="py-3.5 px-5 font-medium text-right">Price (USD)</th>
                  <th class="py-3.5 px-5 font-medium text-right">24h Change</th>
                  <th class="py-3.5 px-5 font-medium text-right hidden lg:table-cell">24h Range</th>
                  <th class="py-3.5 px-5 font-medium text-right">24h Volume</th>
                  <th class="py-3.5 px-5 font-medium text-right">Market Cap</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-400/10 text-sm">
                @for (coin of pagedCoins(); track coin.id) {
                  <tr class="hover:bg-[#142238]/60 transition-colors">
                    <td class="py-3.5 px-5 font-mono-tabular text-xs text-[#64748B]">
                      {{ coin.market_cap_rank ?? '—' }}
                    </td>
                    <td class="py-3.5 px-5">
                      <div class="flex items-center gap-3 min-w-0">
                        @if (coin.image && !hasFailedImage(coin.id)) {
                          <img
                            [src]="coin.image"
                            [alt]="coin.name + ' icon'"
                            referrerpolicy="no-referrer"
                            loading="lazy"
                            (error)="markImageFailed(coin.id)"
                            class="w-7 h-7 rounded-full bg-[#0B1728] object-contain shrink-0"
                          />
                        } @else {
                          <span
                            class="w-7 h-7 rounded-full bg-[#142238] border border-slate-400/20 flex items-center justify-center text-[10px] font-bold text-[#10B981] uppercase shrink-0"
                          >
                            {{ coin.symbol.slice(0, 3) }}
                          </span>
                        }
                        <div class="min-w-0">
                          <div class="font-semibold text-[#F8FAFC] truncate max-w-[200px]">
                            {{ coin.name }}
                          </div>
                          <div class="text-xs text-[#64748B] uppercase font-mono-tabular">
                            {{ coin.symbol }}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td class="py-3.5 px-5 text-right font-mono-tabular font-semibold text-[#F8FAFC]">
                      &#36;{{ formatPrice(coin.current_price) }}
                    </td>
                    <td
                      class="py-3.5 px-5 text-right font-mono-tabular font-semibold"
                      [class]="
                        coin.price_change_percentage_24h === null
                          ? 'text-[#64748B]'
                          : coin.price_change_percentage_24h >= 0
                            ? 'text-[#10B981]'
                            : 'text-[#F87171]'
                      "
                    >
                      <span class="inline-flex items-center justify-end gap-0.5">
                        @if (coin.price_change_percentage_24h !== null) {
                          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">
                            {{ coin.price_change_percentage_24h >= 0 ? 'arrow_drop_up' : 'arrow_drop_down' }}
                          </mat-icon>
                        }
                        <span>{{ formatChange(coin.price_change_percentage_24h) }}</span>
                      </span>
                    </td>
                    <td class="py-3.5 px-5 text-right font-mono-tabular text-xs text-[#94A3B8] hidden lg:table-cell">
                      @if (coin.low_24h !== null && coin.high_24h !== null) {
                        &#36;{{ formatPrice(coin.low_24h) }} – &#36;{{ formatPrice(coin.high_24h) }}
                      } @else {
                        —
                      }
                    </td>
                    <td class="py-3.5 px-5 text-right font-mono-tabular text-[#94A3B8]">
                      {{ formatCompactUsd(coin.total_volume) }}
                    </td>
                    <td class="py-3.5 px-5 text-right font-mono-tabular text-[#F8FAFC]">
                      {{ formatCompactUsd(coin.market_cap) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          <div
            class="px-4 sm:px-6 py-4 bg-[#0B1728]/70 border-t border-slate-400/15 flex flex-col sm:flex-row items-center justify-between gap-3"
          >
            <div class="text-xs text-[#94A3B8] font-mono-tabular">
              Page {{ currentPage() }} of {{ totalPages() }} · {{ filteredCoins().length }} assets matched
            </div>

            <div class="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <button
                type="button"
                [disabled]="currentPage() <= 1"
                (click)="goToPage(currentPage() - 1)"
                class="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] disabled:opacity-40 transition-colors"
              >
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">chevron_left</mat-icon>
                <span>Previous</span>
              </button>

              <div class="hidden sm:flex items-center gap-1">
                @for (p of visiblePageNumbers(); track p) {
                  <button
                    type="button"
                    (click)="goToPage(p)"
                    class="w-9 h-9 rounded-xl text-xs font-mono-tabular font-semibold transition-colors"
                    [class]="
                      p === currentPage()
                        ? 'bg-[#10B981] text-[#07111F]'
                        : 'bg-[#101D30] text-[#94A3B8] hover:text-[#F8FAFC] border border-slate-400/15'
                    "
                  >
                    {{ p }}
                  </button>
                }
              </div>

              <button
                type="button"
                [disabled]="currentPage() >= totalPages()"
                (click)="goToPage(currentPage() + 1)"
                class="inline-flex items-center gap-1 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] disabled:opacity-40 transition-colors"
              >
                <span>Next</span>
                <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">chevron_right</mat-icon>
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class MarketExplorer implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);

  readonly coins = signal<MarketCoin[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly staleWarning = signal(false);
  readonly updatedAt = signal<string | null>(null);

  readonly searchControl = new FormControl('', {nonNullable: true});
  readonly sortControl = new FormControl<SortField>('rank', {nonNullable: true});
  readonly pageSizeControl = new FormControl<number>(25, {nonNullable: true});

  readonly searchQuery = signal('');
  readonly sortField = signal<SortField>('rank');
  readonly pageSize = signal(25);
  readonly currentPage = signal(1);
  readonly activeFilter = signal<MarketFilter>('all');
  readonly failedImages = signal<Record<string, boolean>>({});

  readonly skeletonRows = [1, 2, 3, 4, 5, 6, 7, 8];

  readonly filterTabs: {id: MarketFilter; label: string}[] = [
    {id: 'all', label: 'All 500+'},
    {id: 'top100', label: 'Top 100'},
    {id: 'solana', label: 'Solana Ecosystem'},
    {id: 'gainers', label: 'Gainers (24h)'},
    {id: 'losers', label: 'Losers (24h)'},
  ];

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => {
      this.searchQuery.set(val.trim().toLowerCase());
      this.currentPage.set(1);
    });
    this.sortControl.valueChanges.subscribe((val) => {
      this.sortField.set(val);
      this.currentPage.set(1);
    });
    this.pageSizeControl.valueChanges.subscribe((val) => {
      this.pageSize.set(Number(val) || 50);
      this.currentPage.set(1);
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      void this.loadCoins(false);
    }
  }

  async loadCoins(forceRefresh: boolean): Promise<void> {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      const url = forceRefresh
        ? '/api/market/coins?limit=500&refresh=true'
        : '/api/market/coins?limit=500';
      const res = await fetch(url);
      const body = (await res.json()) as MarketCoinsResponse;

      if (!res.ok || body.source === 'unavailable') {
        this.errorMessage.set(
          body.error || 'Unable to load live cryptocurrency prices right now.',
        );
        return;
      }

      this.coins.set(body.coins ?? []);
      this.updatedAt.set(body.updatedAt ?? new Date().toISOString());
      this.staleWarning.set(Boolean(body.stale));
      if (body.stale && body.error) {
        this.errorMessage.set(body.error);
      }
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Network error loading market data.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  setFilter(filter: MarketFilter): void {
    this.activeFilter.set(filter);
    this.currentPage.set(1);
  }

  clearSearch(): void {
    this.searchControl.setValue('');
  }

  resetFilters(): void {
    this.searchControl.setValue('');
    this.activeFilter.set('all');
    this.sortControl.setValue('rank');
    this.currentPage.set(1);
  }

  goToPage(page: number): void {
    const clamped = Math.min(Math.max(page, 1), this.totalPages());
    this.currentPage.set(clamped);
  }

  hasFailedImage(id: string): boolean {
    return Boolean(this.failedImages()[id]);
  }

  markImageFailed(id: string): void {
    this.failedImages.update((curr) => ({...curr, [id]: true}));
  }

  readonly solanaCoin = computed(
    () => this.coins().find((c) => c.id === 'solana') ?? null,
  );

  readonly gainersCount = computed(
    () => this.coins().filter((c) => (c.price_change_percentage_24h ?? 0) > 0).length,
  );

  readonly losersCount = computed(
    () => this.coins().filter((c) => (c.price_change_percentage_24h ?? 0) < 0).length,
  );

  readonly topGainer = computed(() => {
    const list = this.coins().filter(
      (c) => typeof c.price_change_percentage_24h === 'number' && Number.isFinite(c.price_change_percentage_24h),
    );
    if (list.length === 0) return null;
    return [...list].sort(
      (a, b) => (b.price_change_percentage_24h ?? -9999) - (a.price_change_percentage_24h ?? -9999),
    )[0] ?? null;
  });

  readonly filteredCoins = computed(() => {
    const q = this.searchQuery();
    const filter = this.activeFilter();
    const sort = this.sortField();

    const filtered = this.coins().filter((coin) => {
      if (filter === 'top100' && (coin.market_cap_rank ?? 999) > 100) return false;
      if (filter === 'gainers' && (coin.price_change_percentage_24h ?? 0) <= 0) return false;
      if (filter === 'losers' && (coin.price_change_percentage_24h ?? 0) >= 0) return false;
      if (filter === 'solana' && !SOLANA_ECOSYSTEM_IDS.has(coin.id)) return false;

      if (!q) return true;
      const rankMatch = coin.market_cap_rank ? `#${coin.market_cap_rank}` : '';
      return (
        coin.name.toLowerCase().includes(q) ||
        coin.symbol.toLowerCase().includes(q) ||
        coin.id.toLowerCase().includes(q) ||
        rankMatch === q
      );
    });

    return [...filtered].sort((a, b) => {
      if (sort === 'price') return (b.current_price ?? -1) - (a.current_price ?? -1);
      if (sort === 'change') {
        return (
          (b.price_change_percentage_24h ?? -9999) - (a.price_change_percentage_24h ?? -9999)
        );
      }
      if (sort === 'volume') return (b.total_volume ?? -1) - (a.total_volume ?? -1);
      if (sort === 'market_cap') return (b.market_cap ?? -1) - (a.market_cap ?? -1);
      return (a.market_cap_rank ?? 99999) - (b.market_cap_rank ?? 99999);
    });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredCoins().length / this.pageSize())),
  );

  readonly pagedCoins = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredCoins().slice(start, start + size);
  });

  readonly rangeStart = computed(() => {
    if (this.filteredCoins().length === 0) return 0;
    return (Math.min(this.currentPage(), this.totalPages()) - 1) * this.pageSize() + 1;
  });

  readonly rangeEnd = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    return Math.min(page * this.pageSize(), this.filteredCoins().length);
  });

  readonly visiblePageNumbers = computed(() => {
    const total = this.totalPages();
    const current = Math.min(this.currentPage(), total);
    const start = Math.max(1, current - 2);
    const end = Math.min(total, start + 4);
    const adjustedStart = Math.max(1, end - 4);
    const pages: number[] = [];
    for (let i = adjustedStart; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  });

  formatPrice(price: number | null): string {
    if (price === null || !Number.isFinite(price)) return '—';
    if (price >= 1000) {
      return price.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    }
    if (price >= 1) {
      return price.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 4});
    }
    if (price >= 0.01) {
      return price.toLocaleString('en-US', {minimumFractionDigits: 4, maximumFractionDigits: 5});
    }
    return price.toLocaleString('en-US', {minimumFractionDigits: 6, maximumFractionDigits: 8});
  }

  formatChange(pct: number | null): string {
    if (pct === null || !Number.isFinite(pct)) return '—';
    const prefix = pct > 0 ? '+' : '';
    return `${prefix}${pct.toFixed(2)}%`;
  }

  formatCompactUsd(val: number | null): string {
    if (val === null || !Number.isFinite(val)) return '—';
    if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
    if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
    if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
    if (val >= 1e3) return `$${(val / 1e3).toFixed(1)}K`;
    return `$${val.toLocaleString('en-US', {maximumFractionDigits: 0})}`;
  }
}
