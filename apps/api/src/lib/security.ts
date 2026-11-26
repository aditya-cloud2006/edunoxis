import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const SYMBOLS = '@#$%&*!?';

/** Cryptographically random temporary password (12+ chars, always mixes upper/lower/digit/symbol). */
export function generatePassword(length = 12): string {
  const pick = (set: string) => set[crypto.randomInt(set.length)];
  const chars = [
    pick('ABCDEFGHJKLMNPQRSTUVWXYZ'),
    pick('abcdefghijkmnopqrstuvwxyz'),
    pick('23456789'),
    pick(SYMBOLS),
  ];
  while (chars.length < length) chars.push(pick(PASSWORD_ALPHABET));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.BCRYPT_ROUNDS);
}

// Pre-computed hash so a login for a non-existent account costs the same as one for a real account (no user enumeration via timing).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing-equalisation', env.BCRYPT_ROUNDS);

export async function verifyPassword(plain: string, hash: string | null | undefined): Promise<boolean> {
  if (!hash) {
    await bcrypt.compare(plain, DUMMY_HASH);
    return false;
  }
  return bcrypt.compare(plain, hash);
}

/** Password policy for user-chosen passwords. */
export function assertStrongPassword(pw: string): string | null {
  if (pw.length < 10) return 'Password must be at least 10 characters';
  if (pw.length > 72) return 'Password must be at most 72 characters';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must include upper case, lower case and a digit';
  }
  return null;
}

/** 10-digit Indian-style mobile normalisation so "+91 98270-10000" and "9827010000" are the same guardian. */
export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

export function hmacHex(secret: string, data: string | Buffer): string {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export function otpKey(): string {
  return env.OTP_SECRET || hmacHex(env.JWT_SECRET, 'otp-key-derivation-v1');
}

export function randomDigits(n: number): string {
  let out = '';
  for (let i = 0; i < n; i++) out += crypto.randomInt(10).toString();
  return out;
}
