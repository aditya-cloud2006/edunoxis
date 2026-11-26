import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole, UserStatus, SchoolStatus } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { cacheDel, cacheGet, cacheSet } from '../lib/cache.js';
import { AppError } from '../lib/errors.js';

interface CachedUserAuth {
  id: string;
  role: UserRole;
  schoolId: string | null;
  studentId: string | null;
  name: string;
  status: UserStatus;
  tokenVersion: number;
  mustChangePassword: boolean;
}

interface CachedSchoolStatus {
  status: SchoolStatus;
}

export async function invalidateUserAuthCache(userId: string) {
  await cacheDel(`auth:user:${userId}`);
}

export async function invalidateSchoolAuthCache(schoolId: string) {
  await cacheDel(`auth:school:${schoolId}`);
}

export interface AuthClaims {
  sub: string;
  role: UserRole;
  schoolId: string | null;
  studentId: string | null;
  name: string;
  /** Token version: bumping User.tokenVersion instantly revokes every previously issued token for that user. */
  tv?: number;
}

export interface RequestAuth extends AuthClaims {
  mustChangePassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: RequestAuth;
      tenantId?: string;
      rawBody?: Buffer;
      id?: string;
    }
  }
}

export function signAuthToken(claims: AuthClaims): string {
  return jwt.sign(claims, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyAuthToken(token: string): AuthClaims {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as AuthClaims;
}

/** Builds and signs a session token from a freshly loaded DB user (always carries the current tokenVersion). */
export function issueTokenFor(user: {
  id: string;
  role: UserRole;
  schoolId: string | null;
  studentId: string | null;
  name: string;
  tokenVersion: number;
}): string {
  return signAuthToken({
    sub: user.id,
    role: user.role,
    schoolId: user.schoolId,
    studentId: user.studentId,
    name: user.name,
    tv: user.tokenVersion,
  });
}

/**
 * Authenticates bearer JWT and verifies: user exists + active, token not revoked, tenant school active.
 * Role / tenant always come from the database (cached 60s in Redis), never from the token body.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const token = header.slice(7).trim();
    const claims = verifyAuthToken(token);

    const cacheKey = `auth:user:${claims.sub}`;
    let userAuth = await cacheGet<CachedUserAuth>(cacheKey);
    let schoolStatus: SchoolStatus | null = null;

    if (!userAuth) {
      const dbUser = await prisma.user.findUnique({
        where: { id: claims.sub },
        select: {
          id: true,
          role: true,
          schoolId: true,
          studentId: true,
          name: true,
          status: true,
          tokenVersion: true,
          mustChangePassword: true,
          school: { select: { status: true } },
        },
      });
      if (dbUser) {
        userAuth = {
          id: dbUser.id,
          role: dbUser.role,
          schoolId: dbUser.schoolId,
          studentId: dbUser.studentId,
          name: dbUser.name,
          status: dbUser.status,
          tokenVersion: dbUser.tokenVersion,
          mustChangePassword: dbUser.mustChangePassword,
        };
        schoolStatus = dbUser.school?.status ?? null;
        await cacheSet(cacheKey, userAuth, 60);
        if (dbUser.schoolId && schoolStatus) {
          await cacheSet(`auth:school:${dbUser.schoolId}`, { status: schoolStatus }, 60);
        }
      }
    } else if (userAuth.schoolId) {
      const cachedSchool = await cacheGet<CachedSchoolStatus>(`auth:school:${userAuth.schoolId}`);
      if (cachedSchool) {
        schoolStatus = cachedSchool.status;
      } else {
        const dbSchool = await prisma.school.findUnique({
          where: { id: userAuth.schoolId },
          select: { status: true },
        });
        if (dbSchool) {
          schoolStatus = dbSchool.status;
          await cacheSet(`auth:school:${userAuth.schoolId}`, { status: schoolStatus }, 60);
        }
      }
    }

    if (!userAuth || userAuth.status === 'DISABLED') {
      throw new AppError(401, 'Account is disabled or unavailable', 'UNAUTHORIZED');
    }

    if ((claims.tv ?? 0) !== userAuth.tokenVersion) {
      throw new AppError(401, 'Session has been revoked. Please sign in again.', 'TOKEN_REVOKED');
    }

    if (userAuth.role !== 'SUPER_ADMIN') {
      if (!userAuth.schoolId || !schoolStatus) {
        throw new AppError(403, 'Tenant workspace not assigned', 'TENANT_MISSING');
      }
      if (schoolStatus === 'SUSPENDED' || schoolStatus === 'EXPIRED') {
        throw new AppError(403, `Institution access is ${schoolStatus.toLowerCase()}`, 'TENANT_INACTIVE');
      }
    }

    req.auth = {
      sub: userAuth.id,
      role: userAuth.role,
      schoolId: userAuth.schoolId,
      studentId: userAuth.studentId,
      name: userAuth.name,
      tv: userAuth.tokenVersion,
      mustChangePassword: userAuth.mustChangePassword,
    };
    if (userAuth.schoolId) req.tenantId = userAuth.schoolId;
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError(401, 'Invalid or expired token', 'INVALID_TOKEN'));
  }
}

/** Accounts with a temporary password may only change it (and read /auth/me) until they do. */
export function blockIfPasswordChangeRequired(req: Request, _res: Response, next: NextFunction) {
  if (req.auth?.mustChangePassword) {
    return next(new AppError(403, 'You must change your temporary password before continuing', 'PASSWORD_CHANGE_REQUIRED'));
  }
  next();
}

/** Enforces role-based access control for the route. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    if (!roles.includes(req.auth.role)) {
      return next(new AppError(403, 'Insufficient permissions for this action', 'FORBIDDEN'));
    }
    next();
  };
}

/** Optional network allow-list for the private owner console (SUPER_ADMIN_IP_ALLOWLIST). */
export function requireSuperAdminIp(req: Request, _res: Response, next: NextFunction) {
  if (env.superAdminIps.length === 0) return next();
  const ip = (req.ip || '').replace(/^::ffff:/, '');
  if (!env.superAdminIps.includes(ip)) {
    return next(new AppError(403, 'Super Admin access is not allowed from this network', 'IP_NOT_ALLOWED'));
  }
  next();
}

/** Guarantees every tenant route executes strictly inside the JWT-verified schoolId. */
export function requireTenant(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth?.schoolId) {
    return next(new AppError(403, 'Tenant isolation requires an institution-scoped session', 'TENANT_REQUIRED'));
  }
  req.tenantId = req.auth.schoolId;
  next();
}

/** Ensures a teacher can only access classes they teach or class-teach within their tenant. */
export async function assertTeacherClassAccess(schoolId: string, teacherId: string, classId: string) {
  const [cls, alloc] = await Promise.all([
    prisma.classSection.findFirst({ where: { id: classId, schoolId, classTeacherId: teacherId }, select: { id: true } }),
    prisma.subjectAllocation.findFirst({ where: { schoolId, classId, teacherId }, select: { id: true } }),
  ]);
  if (!cls && !alloc) {
    throw new AppError(403, 'You are not assigned to this class', 'CLASS_FORBIDDEN');
  }
}
