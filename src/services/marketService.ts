export interface MarketTickerItem {
  name: string;
  symbol: string;
  price: string;
  change: string;
  color: string;
  trend: 'up' | 'down';
}

const COIN_CONFIG = [
  { name: 'Ethereum', symbol: 'ETH', pair: 'ETH-USD', color: 'from-biovault-purple to-biovault-blue' },
  { name: 'Bitcoin', symbol: 'BTC', pair: 'BTC-USD', color: 'from-orange-500 to-yellow-600' },
] as const;

async function getSpotAmount(pair: string, date?: string) {
  const url = new URL(`https://api.coinbase.com/v2/prices/${pair}/spot`);
  if (date) {
    url.searchParams.set('date', date);
  }

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Failed to fetch ${pair} price`);
  }

  const payload = await response.json() as { data?: { amount?: string } };
  const amount = Number(payload.data?.amount ?? '0');

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`Invalid ${pair} price`);
  }

  return amount;
}

function formatUsd(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);
}

function formatChangePercent(value: number) {
  const prefix = value >= 0 ? '+' : '';
  return `${prefix}${value.toFixed(1)}%`;
}

export async function getMarketTickers(): Promise<MarketTickerItem[]> {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return await Promise.all(
    COIN_CONFIG.map(async (coin) => {
      const [current, previous] = await Promise.all([
        getSpotAmount(coin.pair),
        getSpotAmount(coin.pair, yesterday),
      ]);

      const changePercent = ((current - previous) / previous) * 100;

      return {
        name: coin.name,
        symbol: coin.symbol,
        price: formatUsd(current),
        change: formatChangePercent(changePercent),
        color: coin.color,
        trend: changePercent >= 0 ? 'up' : 'down',
      };
    }),
  );
}
