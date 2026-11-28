import type { Prisma, School, User } from '@prisma/client';
import { prisma } from './prisma.js';
import { AppError } from './errors.js';
import { issueTokenFor } from '../middleware/auth.js';
import { verifyPassword } from './security.js';
import { invalidateUserAuthCache } from '../middleware/auth.js';
import {
  landingForRole,
  resolveSchoolBranding,
  serializePublicBranding,
  type SchoolBrandingSource,
} from './branding.js';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export const STAFF_ROLES = ['PRINCIPAL', 'ACCOUNTANT', 'LIBRARIAN', 'CLERK'] as const;

export function assertSchoolUsable(school: Pick<School, 'status'>) {
  if (school.status === 'SUSPENDED' || school.status === 'EXPIRED') {
    throw new AppError(403, `Institution is ${school.status.toLowerCase()}`, 'TENANT_INACTIVE');
  }
}

/**
 * Verifies a password with per-account lockout (5 wrong attempts -> 15 min lock) and timing-equalised failure.
 * Returns the user on success; every failure path throws the same generic INVALID_CREDENTIALS error.
 */
export async function checkPasswordWithLockout(user: User | null, password: string): Promise<User> {
  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(429, 'Too many failed attempts. Account is temporarily locked, try again later.', 'ACCOUNT_LOCKED');
  }
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) {
    if (user) {
      const updated = await prisma.user.update({ where: { id: user.id }, data: { failedLogins: { increment: 1 } }, select: { failedLogins: true } });
      if (updated.failedLogins >= MAX_FAILED_LOGINS) {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) },
        });
      }
    }
    throw new AppError(401, 'Invalid login ID or password', 'INVALID_CREDENTIALS');
  }
  if (user.status === 'DISABLED') throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
  return user;
}

export async function markLoggedIn(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
}

export function publicUser(u: Pick<User, 'id' | 'name' | 'role' | 'subject' | 'avatarUrl' | 'mustChangePassword'>) {
  return { id: u.id, name: u.name, role: u.role, subject: u.subject, avatarUrl: u.avatarUrl, mustChangePassword: u.mustChangePassword };
}

export function publicSchool(s: SchoolBrandingSource) {
  return serializePublicBranding(s);
}

export async function sessionFor(user: User, school: School | null) {
  return {
    token: issueTokenFor(user),
    user: publicUser(user),
    landing: landingForRole(user.role),
    ...(school ? { school: await resolveSchoolBranding(school) } : {}),
  };
}

/** Revokes all existing sessions of a user (password change/reset, logout everywhere, disable). */
export async function revokeSessions(userId: string, tx: Prisma.TransactionClient | typeof prisma = prisma) {
  await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
  await invalidateUserAuthCache(userId);
}
