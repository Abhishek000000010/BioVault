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

export async function getVaultItems(username: string) {
  const response = await fetch(`${API_BASE_URL}/vault`, {
    headers: {
      ...getAuthHeaders(),
    },
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to fetch vault items'));
  }
  return await response.json();
}

export async function saveVaultItem(username: string, title: string, encryptedData: string, iv: string) {
  const response = await fetch(`${API_BASE_URL}/vault`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ username, title, encryptedData, iv }),
  });
  if (!response.ok) {
    throw new Error(await readApiError(response, 'Failed to save vault item'));
  }
  return await response.json();
}
