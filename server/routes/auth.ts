import express from 'express';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { createUser, findUserByUsername, updateUserCounter } from '../lib/store.js';
import { signSessionToken } from '../lib/session.js';
import { getBlockchain } from '../lib/blockchain.js';

const router = express.Router();

const rpID = process.env.WEBAUTHN_RP_ID || 'localhost';
const rpName = process.env.WEBAUTHN_RP_NAME || 'BioVault';
const expectedOrigin = process.env.WEBAUTHN_ORIGIN || process.env.APP_URL || 'http://localhost:3000';

const challenges = new Map<string, string>();

function normalizeUsername(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeCredentialId(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (value instanceof Uint8Array || Buffer.isBuffer(value)) {
    return Buffer.from(value).toString('base64url');
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;

    if (typeof record.toString === 'function' && record.toString !== Object.prototype.toString) {
      const stringValue = String(record.toString());
      if (stringValue && stringValue !== '[object Object]') {
        return stringValue;
      }
    }

    if ('buffer' in record && record.buffer instanceof ArrayBuffer) {
      return Buffer.from(new Uint8Array(record.buffer)).toString('base64url');
    }

    if ('buffer' in record && Array.isArray(record.buffer)) {
      return Buffer.from(record.buffer).toString('base64url');
    }

    if ('data' in record && Array.isArray(record.data)) {
      return Buffer.from(record.data).toString('base64url');
    }

    if ('base64' in record && typeof record.base64 === 'string') {
      return Buffer.from(record.base64, 'base64').toString('base64url');
    }
  }

  throw new Error('Stored credential ID has an unsupported format');
}

function isDuplicateUserError(error: unknown) {
  return Boolean(
    error &&
    typeof error === 'object' &&
    'code' in error &&
    (((error as { code?: unknown }).code === 'DUPLICATE_USER') || ((error as { code?: unknown }).code === 11000))
  );
}

function getWalletAddress() {
  return getBlockchain()?.wallet.address ?? null;
}

router.post('/register/options', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    if (!username) return res.status(400).json({ error: 'Username is required' });

    const existingUser = await findUserByUsername(username);
    if (existingUser) return res.status(400).json({ error: 'User already exists' });

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userID: Buffer.from(username),
      userName: username,
      userDisplayName: username,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
        authenticatorAttachment: 'platform',
      },
    });

    challenges.set(username, options.challenge);
    res.json(options);
  } catch (err: any) {
    console.error("DEBUG - Register Options Error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/register/verify', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    const body = req.body.body;
    const expectedChallenge = challenges.get(username);
    if (!expectedChallenge) return res.status(400).json({ error: 'Challenge expired/not found' });

    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin,
      expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
      const { credential } = verification.registrationInfo;
      const { id: credentialID, publicKey: credentialPublicKey, counter } = credential;
      
      await createUser({
        username,
        credential_id: typeof credentialID === 'string' ? credentialID : Buffer.from(credentialID).toString('base64url'),
        public_key: Buffer.from(credentialPublicKey).toString('base64url'),
        counter,
      });

      challenges.delete(username);
      res.json({
        verified: true,
        username,
        sessionToken: signSessionToken({ username }),
        walletAddress: getWalletAddress(),
      });
    } else {
      res.status(400).json({ verified: false });
    }
  } catch (err: any) {
    console.error("DEBUG - Register Verify Error:", err);
    if (isDuplicateUserError(err)) {
      return res.status(400).json({ error: 'User already exists' });
    }
    res.status(400).json({ error: err.message });
  }
});

router.post('/login/options', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    if (!username) return res.status(400).json({ error: 'Username is required' });

    const user = await findUserByUsername(username);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
    });

    challenges.set(username, options.challenge);
    res.json(options);
  } catch (err: any) {
    console.error("DEBUG - Login Options Error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/login/verify', async (req, res) => {
  try {
    const username = normalizeUsername(req.body.username);
    const body = req.body.body;
    const expectedChallenge = challenges.get(username);
    if (!expectedChallenge) return res.status(400).json({ error: 'Challenge expired/not found' });

    const user = await findUserByUsername(username);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const credentialId = normalizeCredentialId(user.credential_id);

    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin,
      expectedRPID: rpID,
      credential: {
        id: credentialId as any,
        publicKey: new Uint8Array(Buffer.from(user.public_key, 'base64url')),
        counter: user.counter,
      },
    });

    if (verification.verified) {
      await updateUserCounter(username, verification.authenticationInfo.newCounter);
      challenges.delete(username);
      res.json({
        verified: true,
        username,
        sessionToken: signSessionToken({ username }),
        walletAddress: getWalletAddress(),
      });
    } else {
      res.status(400).json({ verified: false });
    }
  } catch (err: any) {
    console.error("DEBUG - Login Verify Error:", err);
    res.status(400).json({ error: err.message });
  }
});

router.post('/pin', async (req, res) => {
  let username = '';
  try {
    username = normalizeUsername(req.body.username);
    if (!username) return res.status(400).json({ error: 'Username is required' });

    let user = await findUserByUsername(username);
    if (!user) {
      await createUser({
        username,
        credential_id: 'PIN_AUTH_' + Buffer.from(username).toString('base64url'),
        public_key: 'DUMMY_PIN_PUBLIC_KEY',
        counter: 0,
      });
    }

    res.json({
      verified: true,
      username,
      sessionToken: signSessionToken({ username }),
      walletAddress: getWalletAddress(),
    });
  } catch (err: any) {
    if (isDuplicateUserError(err)) {
      // User was created in parallel or simply exists, which is fine
      res.json({
        verified: true,
        username,
        sessionToken: signSessionToken({ username }),
        walletAddress: getWalletAddress(),
      });
      return;
    }
    console.error("DEBUG - PIN Auth Error:", err);
    res.status(400).json({ error: err.message });
  }
});

export default router;
