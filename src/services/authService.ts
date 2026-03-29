import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import { API_BASE_URL } from '../config.js';

export interface AuthResult {
  verified: boolean;
  username: string;
  sessionToken: string;
  walletAddress: string | null;
}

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

export async function registerBiometrics(username: string): Promise<AuthResult> {
  const optionsResponse = await fetch(`${API_BASE_URL}/auth/register/options`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });

  if (!optionsResponse.ok) {
    throw new Error(await readApiError(optionsResponse, 'Failed to get registration options'));
  }

  const optionsJSON = await optionsResponse.json();

  const registrationResponse = await startRegistration({ optionsJSON });

  const verifyResponse = await fetch(`${API_BASE_URL}/auth/register/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, body: registrationResponse }),
  });

  if (!verifyResponse.ok) {
    throw new Error(await readApiError(verifyResponse, 'Verification failed'));
  }

  return await verifyResponse.json();
}

export async function loginBiometrics(username: string): Promise<AuthResult> {
  const optionsResponse = await fetch(`${API_BASE_URL}/auth/login/options`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  });

  if (!optionsResponse.ok) {
    throw new Error(await readApiError(optionsResponse, 'Failed to get login options'));
  }

  const optionsJSON = await optionsResponse.json();

  const authenticationResponse = await startAuthentication({ optionsJSON });

  const verifyResponse = await fetch(`${API_BASE_URL}/auth/login/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, body: authenticationResponse }),
  });

  if (!verifyResponse.ok) {
    throw new Error(await readApiError(verifyResponse, 'Verification failed'));
  }

  return await verifyResponse.json();
}

export async function loginWithPinApi(username: string): Promise<AuthResult> {
  console.log('Calling loginWithPinApi for', username);
  try {
    const response = await fetch(`${API_BASE_URL}/auth/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    });

    if (!response.ok) {
      const errorMsg = await readApiError(response, 'PIN API failed');
      console.error('PIN API failed:', errorMsg);
      throw new Error(errorMsg);
    }

    const data = await response.json();
    console.log('PIN API response:', data);
    return data;
  } catch (err) {
    console.error('Network or parsing error in loginWithPinApi:', err);
    throw err;
  }
}

