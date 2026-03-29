import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { VaultItemModel, UserModel } from '../models/db.js';
import { isMongoConnected } from './mongodb.js';

export interface StoredUser {
  id?: string;
  username: string;
  email?: string;
  credential_id: string;
  public_key: string;
  counter: number;
  createdAt: string;
}

export interface StoredVaultItem {
  _id: string;
  username: string;
  title: string;
  encrypted_data: string;
  iv: string;
  createdAt: string;
}

export interface StoredTransaction {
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

export interface StoredGuardian {
  id: string;
  username: string;
  guardian_name: string;
  guardian_contact: string;
  status: 'pending' | 'confirmed';
  createdAt: string;
}

export interface StoredRecoveryRequest {
  id: string;
  username: string;
  approvalsRequired: number;
  approvalsCount: number;
  approvedGuardianIds: string[];
  status: 'pending' | 'approved';
  createdAt: string;
}

interface LocalStore {
  users: StoredUser[];
  vaultItems: StoredVaultItem[];
  transactions: StoredTransaction[];
  guardians: StoredGuardian[];
  recoveryRequests: StoredRecoveryRequest[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'biovault-local.json');
let hasLoggedLocalStore = false;

function logLocalStoreUsage() {
  if (!hasLoggedLocalStore) {
    console.warn(`Using local JSON storage fallback at ${STORE_FILE}`);
    hasLoggedLocalStore = true;
  }
}

async function readLocalStore(): Promise<LocalStore> {
  await mkdir(DATA_DIR, { recursive: true });

  try {
    const raw = await readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStore>;

    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      vaultItems: Array.isArray(parsed.vaultItems) ? parsed.vaultItems : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      guardians: Array.isArray(parsed.guardians) ? parsed.guardians : [],
      recoveryRequests: Array.isArray(parsed.recoveryRequests) ? parsed.recoveryRequests : [],
    };
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return { users: [], vaultItems: [], transactions: [], guardians: [], recoveryRequests: [] };
    }

    throw error;
  }
}

async function writeLocalStore(store: LocalStore) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function toStoredUser(record: any): StoredUser {
  return {
    id: String(record.id ?? record._id ?? randomUUID()),
    username: record.username,
    email: record.email ?? undefined,
    credential_id: record.credential_id,
    public_key: record.public_key,
    counter: record.counter,
    createdAt: new Date(record.createdAt ?? Date.now()).toISOString(),
  };
}

function toStoredVaultItem(record: any): StoredVaultItem {
  return {
    _id: String(record._id ?? randomUUID()),
    username: record.username,
    title: record.title,
    encrypted_data: record.encrypted_data,
    iv: record.iv,
    createdAt: new Date(record.createdAt ?? Date.now()).toISOString(),
  };
}

export function getStorageMode() {
  return isMongoConnected() ? 'mongodb' : 'local';
}

export async function findUserByUsername(username: string) {
  const normalizedUsername = username.trim();

  if (isMongoConnected()) {
    const user = await UserModel.findOne({ username: normalizedUsername }).lean();
    return user ? toStoredUser(user) : null;
  }

  logLocalStoreUsage();
  const store = await readLocalStore();
  return store.users.find((user) => user.username === normalizedUsername) ?? null;
}

export async function createUser(user: Omit<StoredUser, 'createdAt'> & { createdAt?: string }) {
  const normalizedUser = {
    ...user,
    username: user.username.trim(),
  };

  if (isMongoConnected()) {
    const createdUser = await UserModel.create(normalizedUser);
    return toStoredUser(createdUser.toObject());
  }

  logLocalStoreUsage();
  const store = await readLocalStore();
  const existingUser = store.users.find((entry) => entry.username === normalizedUser.username);

  if (existingUser) {
    const error = new Error('User already exists') as Error & { code?: string };
    error.code = 'DUPLICATE_USER';
    throw error;
  }

  const nextUser: StoredUser = {
    id: normalizedUser.id ?? randomUUID(),
    ...normalizedUser,
    createdAt: normalizedUser.createdAt ?? new Date().toISOString(),
  };

  store.users.push(nextUser);
  await writeLocalStore(store);
  return nextUser;
}

export async function updateUserCounter(username: string, counter: number) {
  const normalizedUsername = username.trim();

  if (isMongoConnected()) {
    const user = await UserModel.findOne({ username: normalizedUsername });

    if (!user) {
      return null;
    }

    user.counter = counter;
    await user.save();
    return toStoredUser(user.toObject());
  }

  logLocalStoreUsage();
  const store = await readLocalStore();
  const user = store.users.find((entry) => entry.username === normalizedUsername);

  if (!user) {
    return null;
  }

  user.counter = counter;
  await writeLocalStore(store);
  return user;
}

export async function getVaultItemsByUsername(username: string) {
  const normalizedUsername = username.trim();

  if (isMongoConnected()) {
    const items = await VaultItemModel.find({ username: normalizedUsername }).sort({ createdAt: -1 }).lean();
    return items.map((item) => toStoredVaultItem(item));
  }

  logLocalStoreUsage();
  const store = await readLocalStore();

  return store.vaultItems
    .filter((item) => item.username === normalizedUsername)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function createVaultItem(item: Omit<StoredVaultItem, '_id' | 'createdAt'> & { createdAt?: string }) {
  const normalizedItem = {
    ...item,
    username: item.username.trim(),
    title: item.title.trim(),
  };

  if (isMongoConnected()) {
    const createdItem = await VaultItemModel.create(normalizedItem);
    return toStoredVaultItem(createdItem.toObject());
  }

  logLocalStoreUsage();
  const store = await readLocalStore();
  const nextItem: StoredVaultItem = {
    _id: randomUUID(),
    ...normalizedItem,
    createdAt: normalizedItem.createdAt ?? new Date().toISOString(),
  };

  store.vaultItems.push(nextItem);
  await writeLocalStore(store);
  return nextItem;
}

export async function createTransaction(
  transaction: Omit<StoredTransaction, 'id' | 'createdAt'> & { createdAt?: string },
) {
  logLocalStoreUsage();
  const store = await readLocalStore();
  const nextTransaction: StoredTransaction = {
    id: randomUUID(),
    ...transaction,
    createdAt: transaction.createdAt ?? new Date().toISOString(),
  };

  store.transactions.push(nextTransaction);
  await writeLocalStore(store);
  return nextTransaction;
}

export async function getTransactionsByUsername(username: string) {
  const normalizedUsername = username.trim();
  logLocalStoreUsage();
  const store = await readLocalStore();

  return store.transactions
    .filter((item) => item.username === normalizedUsername)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function addGuardian(
  guardian: Omit<StoredGuardian, 'id' | 'createdAt' | 'status'> & { status?: StoredGuardian['status']; createdAt?: string },
) {
  const normalizedGuardian = {
    username: guardian.username.trim(),
    guardian_name: guardian.guardian_name.trim(),
    guardian_contact: guardian.guardian_contact.trim(),
    status: guardian.status ?? 'pending',
    createdAt: guardian.createdAt ?? new Date().toISOString(),
  };

  logLocalStoreUsage();
  const store = await readLocalStore();
  const nextGuardian: StoredGuardian = {
    id: randomUUID(),
    ...normalizedGuardian,
  };

  store.guardians.push(nextGuardian);
  await writeLocalStore(store);
  return nextGuardian;
}

export async function getGuardiansByUsername(username: string) {
  const normalizedUsername = username.trim();
  logLocalStoreUsage();
  const store = await readLocalStore();

  return store.guardians
    .filter((item) => item.username === normalizedUsername)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function createRecoveryRequest(username: string, approvalsRequired: number) {
  const normalizedUsername = username.trim();
  logLocalStoreUsage();
  const store = await readLocalStore();

  const request: StoredRecoveryRequest = {
    id: randomUUID(),
    username: normalizedUsername,
    approvalsRequired,
    approvalsCount: 0,
    approvedGuardianIds: [],
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  store.recoveryRequests.push(request);
  await writeLocalStore(store);
  return request;
}

export async function approveRecoveryRequest(recoveryId: string, guardianId: string) {
  logLocalStoreUsage();
  const store = await readLocalStore();
  const request = store.recoveryRequests.find((item) => item.id === recoveryId);

  if (!request) {
    return null;
  }

  if (!request.approvedGuardianIds.includes(guardianId)) {
    request.approvedGuardianIds.push(guardianId);
    request.approvalsCount += 1;
  }

  if (request.approvalsCount >= request.approvalsRequired) {
    request.status = 'approved';
  }

  await writeLocalStore(store);
  return request;
}

export async function findGuardianByContact(username: string, guardianContact: string) {
  const normalizedUsername = username.trim();
  const normalizedContact = guardianContact.trim();
  logLocalStoreUsage();
  const store = await readLocalStore();

  return store.guardians.find(
    (item) => item.username === normalizedUsername && item.guardian_contact === normalizedContact,
  ) ?? null;
}

export async function getRecoveryRequestById(recoveryId: string) {
  logLocalStoreUsage();
  const store = await readLocalStore();
  return store.recoveryRequests.find((item) => item.id === recoveryId) ?? null;
}
