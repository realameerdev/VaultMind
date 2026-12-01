export interface VerifiedSolanaTokenMeta {
  mint: string;
  symbol: string;
  name: string;
  coingeckoId: string;
  volatility: 'Minimal' | 'Medium' | 'High';
  color: string;
  isStablecoin: boolean;
}

export const VERIFIED_SOLANA_MINTS: Record<string, VerifiedSolanaTokenMeta> = {
  // Native SOL pseudo-mint key for registry consistency
  SOL_NATIVE: {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    name: 'Solana',
    coingeckoId: 'solana',
    volatility: 'High',
    color: '#10B981',
    isStablecoin: false,
  },
  // Wrapped SOL
  So11111111111111111111111111111111111111112: {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'wSOL',
    name: 'Wrapped SOL',
    coingeckoId: 'solana',
    volatility: 'High',
    color: '#34D399',
    isStablecoin: false,
  },
  // Circle USDC (Mainnet SPL)
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    name: 'USD Coin',
    coingeckoId: 'usd-coin',
    volatility: 'Minimal',
    color: '#38BDF8',
    isStablecoin: true,
  },
  // Tether USDT (Mainnet SPL)
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: {
    mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    symbol: 'USDT',
    name: 'Tether USD',
    coingeckoId: 'tether',
    volatility: 'Minimal',
    color: '#22D3EE',
    isStablecoin: true,
  },
  // Wrapped Bitcoin (Portal)
  '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh': {
    mint: '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh',
    symbol: 'BTC',
    name: 'Wrapped Bitcoin (Portal)',
    coingeckoId: 'bitcoin',
    volatility: 'Medium',
    color: '#F59E0B',
    isStablecoin: false,
  },
  // Wrapped Ether (Portal)
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs': {
    mint: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs',
    symbol: 'ETH',
    name: 'Wrapped Ether (Portal)',
    coingeckoId: 'ethereum',
    volatility: 'Medium',
    color: '#818CF8',
    isStablecoin: false,
  },
  // Jito Staked SOL
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: {
    mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
    symbol: 'JitoSOL',
    name: 'Jito Staked SOL',
    coingeckoId: 'jito-staked-sol',
    volatility: 'High',
    color: '#2DD4BF',
    isStablecoin: false,
  },
  // Marinade Staked SOL
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: {
    mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
    symbol: 'mSOL',
    name: 'Marinade Staked SOL',
    coingeckoId: 'msol',
    volatility: 'High',
    color: '#60A5FA',
    isStablecoin: false,
  },
  // Jupiter (JUP)
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    coingeckoId: 'jupiter-exchange-solana',
    volatility: 'High',
    color: '#A3E635',
    isStablecoin: false,
  },
  // Pyth Network
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: {
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    symbol: 'PYTH',
    name: 'Pyth Network',
    coingeckoId: 'pyth-network',
    volatility: 'High',
    color: '#C084FC',
    isStablecoin: false,
  },
};
