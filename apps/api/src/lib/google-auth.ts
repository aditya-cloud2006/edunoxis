import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { env } from '../config/env.js';

let _client: OAuth2Client | null = null;

function getClient(): OAuth2Client {
  if (!_client) {
    _client = new OAuth2Client(env.GOOGLE_CLIENT_ID || undefined);
  }
  return _client;
}

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * Verifies a Google ID token cryptographically (signature, audience, expiry, email_verified).
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile> {
  const client = getClient();
  const ticket = await client.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });
  const payload: TokenPayload | undefined = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new Error('Invalid Google ID token payload');
  }
  if (!payload.email_verified) {
    throw new Error('Google email address is not verified');
  }
  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name ?? payload.email.split('@')[0],
    avatarUrl: payload.picture ?? null,
  };
}
