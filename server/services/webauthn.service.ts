import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  GenerateRegistrationOptionsOpts,
  VerifyRegistrationResponseOpts,
  GenerateAuthenticationOptionsOpts,
  VerifyAuthenticationResponseOpts,
} from '@simplewebauthn/server';

/**
 * WebAuthn Service
 * 
 * This service handles the server-side logic for WebAuthn (Biometric Authentication).
 * It uses the @simplewebauthn/server library to generate options for the client
 * and verify responses from the client.
 */

const rpID = process.env.WEBAUTHN_RP_ID || 'localhost';
const rpName = process.env.WEBAUTHN_RP_NAME || 'BioVault';
const origin = process.env.WEBAUTHN_ORIGIN || 'http://localhost:3000';

/**
 * Generates options for a user to register a new biometric credential.
 * This is the first step in the registration process (Ceremony).
 * 
 * @param userId - Unique identifier for the user (must be a string or Buffer)
 * @param userName - The user's display name or username
 * @param excludeCredentials - List of existing credentials to prevent re-registration on the same device
 * @returns Registration options to be sent to the client
 */
export const getRegistrationOptions = async (
  userId: string,
  userName: string,
  excludeCredentials: any[] = []
) => {
  const opts: GenerateRegistrationOptionsOpts = {
    rpName,
    rpID,
    userID: new TextEncoder().encode(userId),
    userName,
    userDisplayName: userName,
    attestationType: 'none',
    excludeCredentials: excludeCredentials.map((cred) => ({
      id: cred.credentialID,
      type: 'public-key',
      transports: cred.transports,
    })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'required',
      authenticatorAttachment: 'platform',
    },
  };

  return await generateRegistrationOptions(opts);
};

/**
 * Verifies the response from the client after they have completed the registration ceremony.
 * This step confirms the credential is valid and can be stored in the database.
 * 
 * @param body - The response from the client's navigator.credentials.create()
 * @param expectedChallenge - The challenge that was sent in the registration options (stored in session)
 * @returns Verification result including the new credential information (publicKey, credentialID, etc.)
 */
export const verifyRegistration = async (
  body: any,
  expectedChallenge: string
) => {
  const opts: VerifyRegistrationResponseOpts = {
    response: body,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: true,
  };

  return await verifyRegistrationResponse(opts);
};

/**
 * Generates options for a user to authenticate using an existing biometric credential.
 * This is the first step in the login/authentication process.
 * 
 * @param allowCredentials - List of credentials the user is allowed to use for authentication
 * @returns Authentication options to be sent to the client
 */
export const getAuthenticationOptions = async (allowCredentials: any[] = []) => {
  const opts: GenerateAuthenticationOptionsOpts = {
    rpID,
    allowCredentials: allowCredentials.map((cred) => ({
      id: cred.credentialID,
      type: 'public-key',
      transports: cred.transports,
    })),
    userVerification: 'required',
  };

  return await generateAuthenticationOptions(opts);
};

/**
 * Verifies the response from the client after they have completed the authentication ceremony.
 * This step confirms the user's identity using their biometric credential.
 * 
 * @param body - The response from the client's navigator.credentials.get()
 * @param expectedChallenge - The challenge that was sent in the authentication options (stored in session)
 * @param credential - The stored credential information from the database to verify against
 * @returns Verification result including whether the authentication was successful
 */
export const verifyAuthentication = async (
  body: any,
  expectedChallenge: string,
  credential: any
) => {
  const opts: VerifyAuthenticationResponseOpts = {
    response: body,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: credential.credentialID,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports,
    },
    requireUserVerification: true,
  };

  return await verifyAuthenticationResponse(opts);
};
