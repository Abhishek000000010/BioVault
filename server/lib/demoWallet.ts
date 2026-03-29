import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

interface DemoWalletStore {
  balances: Record<string, string>;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'biovault-demo-wallet.json');

async function readStore(): Promise<DemoWalletStore> {
  await mkdir(DATA_DIR, { recursive: true });

  try {
    const raw = await readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DemoWalletStore>;

    return {
      balances: parsed.balances && typeof parsed.balances === 'object' ? parsed.balances : {},
    };
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return { balances: {} };
    }

    throw error;
  }
}

async function writeStore(store: DemoWalletStore) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

export async function getDemoBalance(username: string) {
  const store = await readStore();
  return store.balances[username] ?? '0';
}

export async function addDemoBalance(username: string, amountEth: string) {
  const store = await readStore();
  const current = Number(store.balances[username] ?? '0');
  const next = current + Number(amountEth);
  store.balances[username] = next.toFixed(6);
  await writeStore(store);
  return store.balances[username];
}

export async function subtractDemoBalance(username: string, amountEth: string) {
  const store = await readStore();
  const current = Number(store.balances[username] ?? '0');
  const next = current - Number(amountEth);

  if (next < -0.0000001) {
    throw new Error('Insufficient demo balance');
  }

  store.balances[username] = Math.max(next, 0).toFixed(6);
  await writeStore(store);
  return store.balances[username];
}
