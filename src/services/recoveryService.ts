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

export interface GuardianRecord {
  id: string;
  username: string;
  guardian_name: string;
  guardian_contact: string;
  status: 'pending' | 'confirmed';
  createdAt: string;
}

export async function getGuardians(): Promise<GuardianRecord[]> {
  const response = await fetch(`${API_BASE_URL}/recovery/guardians`, {
    headers: {
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to fetch guardians'));
  }

  return await response.json();
}

export async function addGuardian(guardianName: string, guardianContact: string) {
  const response = await fetch(`${API_BASE_URL}/recovery/add-guardian`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ guardianName, guardianContact }),
  });

  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to add guardian'));
  }

  return await response.json();
}
