import { API_BASE_URL } from '../config.js';
import { getAuthHeaders } from './apiService.js';

async function readApiError(response: Response, fallbackMessage: string) {
  const text = await response.text();

  if (!text) {
    return fallbackMessage;
  }

  try {
    const data = JSON.parse(text) as { error?: string; message?: string };
    return data.error || data.message || fallbackMessage;
  } catch {
    return text;
  }
}

export interface WalletSummary {
  address: string;
  network: string;
  chainId: number;
  balanceEth: string;
  realBalanceEth: string;
  demoBalanceEth: string;
  isDemoMode: boolean;
}

export interface SentTransaction {
  hash: string;
  from: string;
  to: string;
  amountEth: string;
  status: string;
  blockNumber: number | null;
  requestedBy: string | null;
  gasUsed: string | null;
  mode?: 'demo' | 'onchain';
  remainingDemoBalanceEth?: string;
}

export interface TransactionHistoryItem {
  id: string;
  username: string;
  tx_hash: string;
  from_address: string;
  to_address: string;
  amount_eth: string;
  gas_fee_eth: string | null;
  status: string;
  network: string;
  mode: 'demo' | 'onchain';
  createdAt: string;
}

export async function getWalletSummary(): Promise<WalletSummary> {
  const response = await fetch(`${API_BASE_URL}/wallet/summary`, {
    headers: {
      ...getAuthHeaders(),
    },
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to fetch wallet summary'));
  }
  return await response.json();
}

export async function addDemoFunds(amountEth = '0.02') {
  const response = await fetch(`${API_BASE_URL}/wallet/demo-credit`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ amountEth }),
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to add demo funds'));
  }

  return await response.json();
}

export async function sendWalletTransaction(username: string, to: string, amountEth: string): Promise<SentTransaction> {
  const response = await fetch(`${API_BASE_URL}/wallet/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ username, to, amountEth }),
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to send transaction'));
  }

  return await response.json();
}

export async function getTransactionHistory(): Promise<TransactionHistoryItem[]> {
  const response = await fetch(`${API_BASE_URL}/wallet/history`, {
    headers: {
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to fetch transaction history'));
  }

  return await response.json();
}
