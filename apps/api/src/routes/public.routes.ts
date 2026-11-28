import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import type { School, User } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAuth, requireSuperAdminIp, issueTokenFor, invalidateUserAuthCache } from '../middleware/auth.js';
import { recordAudit } from '../lib/audit.js';
import { verifyGoogleIdToken } from '../lib/google-auth.js';
import { cacheGet, cacheSet } from '../lib/cache.js';
import { getRedis, requireRedisForSecurity } from '../lib/redis.js';
import { parseStrictBody } from '../lib/validation.js';
import { env } from '../config/env.js';
import { assertStrongPassword, hashPassword, hmacHex, normalizePhone, otpKey, randomDigits, safeEqualHex, verifyPassword } from '../lib/security.js';
import { assertSchoolUsable, checkPasswordWithLockout, markLoggedIn, publicUser, revokeSessions, sessionFor, STAFF_ROLES } from '../lib/session.js';
import { deriveShortName, getPublicBrandingByCode, resolveSchoolBranding } from '../lib/branding.js';
import { nextSeq } from '../lib/sequence.js';
import { enqueueSms } from '../lib/smsQueue.js';

export const publicRouter = Router();

const schoolCodeField = z.string().trim().min(2).max(24);
const phoneField = z.string().trim().min(10).max(24);

const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  schoolName: z.string().trim().max(160).optional(),
  phone: phoneField,
  message: z.string().trim().max(1000).optional(),
});

const signupInstSchema = z.object({
  schoolName: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  adminName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: phoneField,
  password: z.string().min(10).max(72),
  planName: z.string().trim().max(60).default('Standard'),
});

const staffLoginSchema = z.object({
  schoolCode: schoolCodeField,
  username: z.string().trim().min(2).max(80),
  password: z.string().min(1).max(200),
});

const superLoginSchema = z.object({
  username: z.string().trim().min(2).max(120),
  password: z.string().min(1).max(200),
});

const studentLoginSchema = z.object({
  schoolCode: schoolCodeField,
  phone: phoneField,
  otp: z.string().trim().min(4).max(8),
});

const otpSendSchema = z.object({ schoolCode: schoolCodeField, phone: phoneField });

/** Per-key daily/period counter in Redis. Fails closed in production when Redis is down. */
async function bumpCounter(key: string, ttlSeconds: number): Promise<number> {
  const redis = requireRedisForSecurity();
  if (!redis) return 0;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, ttlSeconds);
  return n;
}

function mapRedisDown<T>(p: Promise<T>): Promise<T> {
  return p.catch((e) => {
    if (e instanceof Error && e.message === 'REDIS_UNAVAILABLE') {
      throw new AppError(503, 'Service temporarily unavailable, please retry shortly', 'SERVICE_UNAVAILABLE');
    }
    throw e;
  });
}

publicRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    const cached = await cacheGet<unknown[]>('cache:plans');
    if (cached) return res.json({ plans: cached });
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' },
      select: { id: true, code: true, name: true, priceMonthly: true, studentLimit: true, features: true },
    });
    await cacheSet('cache:plans', plans, 300);
    return res.json({ plans });
  })
);

publicRouter.get('/auth/config', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json({
    googleEnabled: Boolean(env.GOOGLE_CLIENT_ID),
    googleClientId: env.GOOGLE_CLIENT_ID || null,
    allowDemoOtp: env.allowDemoOtp,
    signupEnabled: env.signupEnabled,
  });
});

publicRouter.get(
  '/school-branding/:schoolCode',
  asyncHandler(async (req, res) => {
    await mapRedisDown(
      (async () => {
        const n = await bumpCounter(`cap:brand:${req.ip}`, 300);
        if (n > 60) throw new AppError(429, 'Too many branding lookups, please try again shortly', 'RATE_LIMITED');
      })()
    );
    const code = String(req.params.schoolCode || '').trim();
    if (!/^[a-zA-Z0-9-]{2,24}$/.test(code)) {
      throw new AppError(404, 'Institution not found', 'NOT_FOUND');
    }
    const branding = await getPublicBrandingByCode(code);
    if (!branding) {
      throw new AppError(404, 'Institution not found', 'NOT_FOUND');
    }
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=240');
    res.json({ branding });
  })
);

publicRouter.post(
  '/leads',
  asyncHandler(async (req, res) => {
    const data = parseStrictBody(leadSchema, req.body);
    await mapRedisDown(
      (async () => {
        const n = await bumpCounter(`cap:lead:${req.ip}`, 3600);
        if (n > 10) throw new AppError(429, 'Too many requests, please try later', 'RATE_LIMITED');
      })()
    );
    await prisma.leadDemoRequest.create({ data });
    res.status(201).json({ received: true });
  })
);

// ------------------------------------------------------------------ OTP (parents / students)

async function findSchoolByCode(code: string) {
  return prisma.school.findUnique({ where: { code: code.toUpperCase() } });
}

publicRouter.post(
  '/auth/otp/send',
  asyncHandler(async (req, res) => {
    const { schoolCode, phone: rawPhone } = parseStrictBody(otpSendSchema, req.body);
    const phone = normalizePhone(rawPhone);
    if (phone.length !== 10) throw new AppError(400, 'Enter a valid 10 digit mobile number', 'VALIDATION_ERROR');

    const school = await findSchoolByCode(schoolCode);
    // Same generic answer for unknown school / unknown phone: no enumeration of schools or parents.
    const generic = { sent: true, expiresInSeconds: 300 };
    if (!school || school.status === 'SUSPENDED' || school.status === 'EXPIRED') return res.json(generic);

    const child = await prisma.student.findFirst({
      where: { schoolId: school.id, guardianPhone: { endsWith: phone } },
      select: { id: true, name: true },
    });
    if (!child) return res.json(generic);

    await mapRedisDown(
      (async () => {
        const redis = requireRedisForSecurity();
        const useDemo = env.allowDemoOtp && !env.SMS_WEBHOOK_URL;
        if (redis) {
          // 30s resend cooldown + hourly cap per phone (SMS cost protection)
          const cool = await redis.set(`otpcool:${school.id}:${phone}`, '1', 'EX', 30, 'NX');
          if (cool !== 'OK') throw new AppError(429, 'Please wait 30 seconds before requesting another OTP', 'OTP_COOLDOWN');
          const hourly = await bumpCounter(`otphour:${school.id}:${phone}`, 3600);
          if (hourly > 6) throw new AppError(429, 'Too many OTP requests for this number. Try again in an hour.', 'OTP_LIMIT');
        }
        const otp = useDemo ? '1234' : randomDigits(6);
        if (redis) {
          const k = `otp:${school.id}:${phone}`;
          await redis.multi().set(k, hmacHex(otpKey(), `${school.id}:${phone}:${otp}`), 'EX', 300).del(`otpatt:${school.id}:${phone}`).exec();
        }
        if (env.SMS_WEBHOOK_URL) {
          await enqueueSms({
            kind: 'OTP',
            phone,
            otp,
            schoolCode: school.code,
            studentName: child.name,
          });
        }
        if (useDemo) res.locals.demoOtp = otp;
      })()
    );

    res.json({ ...generic, ...(res.locals.demoOtp ? { demoOtp: res.locals.demoOtp } : {}) });
  })
);

async function verifyOtp(schoolId: string, phone: string, otp: string): Promise<boolean> {
  const redis = requireRedisForSecurity();
  const demoOk = env.allowDemoOtp && otp === '1234';
  if (!redis) return demoOk; // dev without Redis only
  const attKey = `otpatt:${schoolId}:${phone}`;
  const attempts = await redis.incr(attKey);
  if (attempts === 1) await redis.expire(attKey, 300);
  if (attempts > 5) throw new AppError(429, 'Too many wrong OTP attempts. Request a new OTP.', 'OTP_LOCKED');
  const stored = await redis.get(`otp:${schoolId}:${phone}`);
  if (!stored) return demoOk;
  const incoming = hmacHex(otpKey(), `${schoolId}:${phone}:${otp}`);
  if (!safeEqualHex(stored, incoming)) return false;
  await redis.del(`otp:${schoolId}:${phone}`, attKey); // one-time use
  return true;
}

publicRouter.post(
  '/auth/login/student',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(studentLoginSchema, req.body);
    const phone = normalizePhone(body.phone);
    const school = await findSchoolByCode(body.schoolCode);
    if (!school) throw new AppError(401, 'Invalid OTP or details', 'INVALID_OTP');
    assertSchoolUsable(school);

    const ok = await mapRedisDown(verifyOtp(school.id, phone, body.otp));
    if (!ok) throw new AppError(401, 'Invalid or expired OTP', 'INVALID_OTP');

    const children = await prisma.student.findMany({
      where: { schoolId: school.id, guardianPhone: { endsWith: phone } },
      include: { cls: { select: { name: true } }, portalUser: true },
      orderBy: [{ name: 'asc' }],
      take: 12,
    });
    if (!children.length) throw new AppError(401, 'Invalid OTP or details', 'INVALID_OTP');

    // Ensure a portal user exists for every child (OTP-only accounts: no password at all).
    const users: User[] = [];
    for (const c of children) {
      let u = c.portalUser;
      if (!u) {
        u = await prisma.user.upsert({
          where: { schoolId_username: { schoolId: school.id, username: `parent.${c.admNo.toLowerCase()}` } },
          update: {},
          create: {
            schoolId: school.id,
            role: 'STUDENT_PARENT',
            name: c.guardianName,
            username: `parent.${c.admNo.toLowerCase()}`,
            phone: c.guardianPhone,
            passwordHash: '',
            studentId: c.id,
          },
        });
      }
      if (u.status === 'DISABLED') continue;
      users.push(u);
    }
    if (!users.length) throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');

    const active = users[0];
    await markLoggedIn(active.id);
    const child = children.find((c) => c.id === active.studentId)!;
    res.json({
      ...(await sessionFor(active, school)),
      student: { id: child.id, name: child.name, admNo: child.admNo, cls: child.cls.name, roll: child.roll },
      children: children
        .filter((c) => users.some((u) => u.studentId === c.id))
        .map((c) => ({ id: c.id, name: c.name, admNo: c.admNo, cls: c.cls.name, roll: c.roll })),
    });
  })
);

// ------------------------------------------------------------------ Password logins

async function passwordLogin(schoolCode: string, username: string, password: string, roles: readonly string[]) {
  const school = await findSchoolByCode(schoolCode);
  const user = school
    ? await prisma.user.findFirst({ where: { schoolId: school.id, username: username.toLowerCase(), role: { in: roles as never[] } } })
    : null;
  const checked = await checkPasswordWithLockout(school ? user : null, password);
  assertSchoolUsable(school!);
  await markLoggedIn(checked.id);
  return sessionFor(checked, school);
}

publicRouter.post(
  '/auth/login/institution',
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(staffLoginSchema, req.body);
    res.json(await passwordLogin(b.schoolCode, b.username, b.password, STAFF_ROLES));
  })
);

publicRouter.post(
  '/auth/login/teacher',
  asyncHandler(async (req, res) => {
    const b = parseStrictBody(staffLoginSchema, req.body);
    res.json(await passwordLogin(b.schoolCode, b.username, b.password, ['TEACHER']));
  })
);

publicRouter.post(
  '/auth/login/super',
  requireSuperAdminIp,
  asyncHandler(async (req, res) => {
    const { username, password } = parseStrictBody(superLoginSchema, req.body);
    const user = await prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN', OR: [{ username: username.toLowerCase() }, { email: username.toLowerCase() }] },
    });
    const checked = await checkPasswordWithLockout(user, password);
    await markLoggedIn(checked.id);
    res.json(await sessionFor(checked, null));
  })
);

// ------------------------------------------------------------------ Session management

publicRouter.get(
  '/auth/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.sub },
      select: {
        id: true, name: true, role: true, username: true, subject: true, avatarUrl: true, mustChangePassword: true,
        school: {
          select: {
            id: true, code: true, name: true, displayName: true, shortName: true, tagline: true,
            logoFileId: true, logoUrl: true, institutionType: true, brandColor: true, city: true, status: true,
          },
        },
        student: { select: { id: true, admNo: true, name: true, roll: true, cls: { select: { name: true } } } },
      },
    });
    if (!user) return res.json({ user: null });
    const resolvedSchool = user.school ? await resolveSchoolBranding(user.school) : null;
    res.json({ user: { ...user, school: resolvedSchool } });
  })
);

const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(10).max(72) });

publicRouter.post(
  '/auth/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = parseStrictBody(changePasswordSchema, req.body);
    const user = await prisma.user.findUnique({ where: { id: req.auth!.sub } });
    if (!user || !user.passwordHash) throw new AppError(400, 'This account signs in without a password', 'NO_PASSWORD');
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new AppError(401, 'Current password is incorrect', 'INVALID_CREDENTIALS');
    }
    const weak = assertStrongPassword(newPassword);
    if (weak) throw new AppError(400, weak, 'WEAK_PASSWORD');
    if (newPassword === currentPassword) throw new AppError(400, 'New password must be different', 'WEAK_PASSWORD');

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, tokenVersion: { increment: 1 } },
    });
    await invalidateUserAuthCache(user.id);
    await recordAudit({ schoolId: user.schoolId, actorId: user.id, actorRole: user.role, action: 'PASSWORD_CHANGED', entity: 'User', entityId: user.id });
    res.json({ token: issueTokenFor(updated), changed: true });
  })
);

publicRouter.post(
  '/auth/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await revokeSessions(req.auth!.sub);
    res.json({ loggedOutEverywhere: true });
  })
);

// ------------------------------------------------------------------ Institution self-signup

async function createTrialSchool(req: Request, input: {
  schoolName: string; city: string; plan: { id: string; name: string; priceMonthly: number };
  admin: { name: string; email: string; phone: string; passwordHash: string; googleId?: string; avatarUrl?: string | null };
}) {
  if (!env.signupEnabled) throw new AppError(403, 'Self signup is disabled. Contact sales to onboard your institution.', 'SIGNUP_DISABLED');
  const n = await mapRedisDown(bumpCounter(`cap:signup:${req.ip}`, 86_400));
  if (n > env.SIGNUP_DAILY_LIMIT_PER_IP) throw new AppError(429, 'Signup limit reached for today from this network', 'RATE_LIMITED');

  const prefix = input.schoolName.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
  const expiryDate = new Date(Date.now() + 30 * 86_400_000);
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = `${prefix}-${crypto.randomInt(1000, 10000)}`;
    try {
      return await prisma.$transaction(async (tx) => {
        const school = await tx.school.create({
          data: {
            code,
            name: input.schoolName,
            displayName: input.schoolName,
            shortName: deriveShortName(input.schoolName, code),
            city: input.city,
            planId: input.plan.id,
            status: 'TRIAL',
            expiryDate,
          },
        });
        const admin = await tx.user.create({
          data: {
            schoolId: school.id, role: 'PRINCIPAL', name: input.admin.name, username: 'principal',
            email: input.admin.email.toLowerCase(), phone: input.admin.phone, passwordHash: input.admin.passwordHash,
            googleId: input.admin.googleId, avatarUrl: input.admin.avatarUrl ?? null,
          },
        });
        const seq = await nextSeq(tx, 'platform-invoice', String(new Date().getFullYear()));
        await tx.subscriptionInvoice.create({
          data: {
            invoiceNo: `INV-${new Date().getFullYear()}-${String(seq).padStart(6, '0')}`,
            schoolId: school.id, planName: input.plan.name, amount: input.plan.priceMonthly, status: 'OVERDUE',
          },
        });
        return { school, admin };
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002' && attempt < 5 && !input.admin.googleId) continue; // school code collision
      throw e;
    }
  }
  throw new AppError(503, 'Could not allocate a school code, please retry', 'RETRY');
}

publicRouter.post(
  '/auth/signup-institution',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(signupInstSchema, req.body);
    const weak = assertStrongPassword(body.password);
    if (weak) throw new AppError(400, weak, 'WEAK_PASSWORD');
    const plan = await prisma.plan.findFirst({ where: { name: body.planName, isActive: true } });
    if (!plan) throw new AppError(400, 'Selected subscription plan does not exist', 'INVALID_PLAN');

    const { school, admin } = await createTrialSchool(req, {
      schoolName: body.schoolName, city: body.city, plan,
      admin: { name: body.adminName, email: body.email, phone: body.phone, passwordHash: await hashPassword(body.password) },
    });
    await recordAudit({ schoolId: school.id, actorId: admin.id, actorRole: 'PRINCIPAL', action: 'SIGNUP_INSTITUTION', entity: 'School', entityId: school.id });
    const sess = await sessionFor(admin, school);
    res.status(201).json({ ...sess, school: { ...sess.school, expiryDate: school.expiryDate }, credentials: { schoolCode: school.code, username: admin.username } });
  })
);

// ------------------------------------------------------------------ Google sign-in

const googleLoginSchema = z.object({
  idToken: z.string().min(10).max(4096),
  schoolCode: schoolCodeField.optional(),
  portal: z.enum(['user', 'institution', 'super']).optional(),
});

const googleSignupInstSchema = z.object({
  idToken: z.string().min(10).max(4096),
  schoolName: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(100),
  phone: phoneField,
  planName: z.string().trim().max(60).default('Standard'),
});

async function googleProfile(idToken: string) {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError(501, 'Google Sign-In is not configured on the server', 'GOOGLE_NOT_CONFIGURED');
  try {
    return await verifyGoogleIdToken(idToken);
  } catch {
    throw new AppError(401, 'Invalid, unverified, or expired Google ID token', 'GOOGLE_TOKEN_INVALID');
  }
}

async function linkGoogle(user: User, profile: { googleId: string; avatarUrl: string | null }): Promise<User> {
  if (user.googleId === profile.googleId && user.avatarUrl === profile.avatarUrl) return user;
  // A Google identity may be attached to exactly one account; never steal it from another one.
  const owner = await prisma.user.findUnique({ where: { googleId: profile.googleId }, select: { id: true } });
  if (owner && owner.id !== user.id) throw new AppError(409, 'This Google account is linked to a different user', 'GOOGLE_ALREADY_LINKED');
  if (user.googleId && user.googleId !== profile.googleId) throw new AppError(403, 'A different Google account is linked to this user', 'GOOGLE_MISMATCH');
  return prisma.user.update({ where: { id: user.id }, data: { googleId: profile.googleId, avatarUrl: profile.avatarUrl } });
}

publicRouter.post(
  '/auth/google',
  asyncHandler(async (req, res) => {
    const { idToken, schoolCode, portal } = parseStrictBody(googleLoginSchema, req.body);
    const profile = await googleProfile(idToken);
    const match = { OR: [{ googleId: profile.googleId }, { email: profile.email }] };

    if (portal === 'super') {
      if (env.superAdminIps.length && !env.superAdminIps.includes((req.ip || '').replace(/^::ffff:/, ''))) {
        throw new AppError(403, 'Super Admin access is not allowed from this network', 'IP_NOT_ALLOWED');
      }
      const found = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', ...match } });
      if (!found) throw new AppError(401, 'No Super Admin account linked to this Google email', 'GOOGLE_USER_NOT_FOUND');
      if (found.status === 'DISABLED') throw new AppError(403, 'Account is disabled', 'ACCOUNT_DISABLED');
      const user = await linkGoogle(found, profile);
      await markLoggedIn(user.id);
      return res.json(await sessionFor(user, null));
    }

    const roleFilter =
      portal === 'institution' ? { in: [...STAFF_ROLES] as never[] } : portal === 'user' ? { in: ['TEACHER', 'STUDENT_PARENT'] as never[] } : { not: 'SUPER_ADMIN' as const };

    const candidates = await prisma.user.findMany({
      where: {
        role: roleFilter,
        status: { not: 'DISABLED' },
        ...(schoolCode ? { school: { code: schoolCode.toUpperCase() } } : {}),
        ...match,
      },
      include: { school: true },
      take: 10,
    });
    const usable = candidates.filter((c) => c.school && c.school.status !== 'SUSPENDED' && c.school.status !== 'EXPIRED');
    if (!usable.length) {
      throw new AppError(404, `No account found for ${profile.email}. Ask your institution admin to add this email.`, 'GOOGLE_USER_NOT_FOUND');
    }
    if (usable.length > 1) {
      return res.json({
        requiresSchoolSelection: true,
        schools: usable.map((m) => ({
          code: m.school!.code,
          name: (m.school!.displayName || m.school!.name),
          role: m.role,
        })),
      });
    }
    const user = await linkGoogle(usable[0], profile);
    const school = usable[0].school as School;
    await markLoggedIn(user.id);
    res.json(await sessionFor(user, school));
  })
);

publicRouter.post(
  '/auth/google/signup-institution',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(googleSignupInstSchema, req.body);
    const profile = await googleProfile(body.idToken);
    if (await prisma.user.findUnique({ where: { googleId: profile.googleId } })) {
      throw new AppError(409, 'This Google account is already linked to an institution. Sign in instead.', 'GOOGLE_ALREADY_LINKED');
    }
    const plan = await prisma.plan.findFirst({ where: { name: body.planName, isActive: true } });
    if (!plan) throw new AppError(400, 'Selected subscription plan does not exist', 'INVALID_PLAN');

    const { school, admin } = await createTrialSchool(req, {
      schoolName: body.schoolName, city: body.city, plan,
      admin: { name: profile.name, email: profile.email, phone: body.phone, passwordHash: '', googleId: profile.googleId, avatarUrl: profile.avatarUrl },
    });
    await recordAudit({ schoolId: school.id, actorId: admin.id, actorRole: 'PRINCIPAL', action: 'GOOGLE_SIGNUP_INSTITUTION', entity: 'School', entityId: school.id });
    const sess = await sessionFor(admin, school);
    res.status(201).json({ ...sess, school: { ...sess.school, expiryDate: school.expiryDate } });
  })
);

const activateUserSchema = z.object({
  schoolCode: schoolCodeField,
  role: z.enum(['student', 'teacher']),
  code: z.string().trim().min(2).max(80),
  phone: phoneField,
  email: z.string().trim().email().max(160).optional(),
});

publicRouter.post(
  '/auth/activate-user',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(activateUserSchema, req.body);
    await mapRedisDown(
      (async () => {
        const n = await bumpCounter(`cap:act:${req.ip}`, 3600);
        if (n > 20) throw new AppError(429, 'Too many attempts, please try later', 'RATE_LIMITED');
      })()
    );
    const phone = normalizePhone(body.phone);
    if (phone.length !== 10) throw new AppError(400, 'Enter a valid 10 digit mobile number', 'VALIDATION_ERROR');
    const school = await findSchoolByCode(body.schoolCode);
    if (!school) throw new AppError(404, 'Matching account record not found', 'NOT_FOUND');
    assertSchoolUsable(school);

    if (body.role === 'teacher') {
      const user = await prisma.user.findFirst({
        where: { schoolId: school.id, role: 'TEACHER', username: body.code.toLowerCase(), phone: { endsWith: phone } },
      });
      if (!user || user.status === 'DISABLED') throw new AppError(404, 'Matching teacher record not found', 'NOT_FOUND');
      if (body.email && !user.email) {
        await prisma.user.update({ where: { id: user.id }, data: { email: body.email.toLowerCase() } });
      }
      return res.json({ activated: true, role: 'TEACHER', name: user.name, school: await resolveSchoolBranding(school) });
    }

    const student = await prisma.student.findFirst({
      where: { schoolId: school.id, admNo: body.code.toUpperCase(), guardianPhone: { endsWith: phone }, isActive: true },
      include: { portalUser: true },
    });
    if (!student) throw new AppError(404, 'Matching student record not found', 'NOT_FOUND');
    const portalUser =
      student.portalUser ??
      (await prisma.user.upsert({
        where: { schoolId_username: { schoolId: school.id, username: `parent.${student.admNo.toLowerCase()}` } },
        update: {},
        create: {
          schoolId: school.id,
          role: 'STUDENT_PARENT',
          name: student.guardianName,
          username: `parent.${student.admNo.toLowerCase()}`,
          phone: student.guardianPhone,
          passwordHash: '',
          studentId: student.id,
        },
      }));
    if (body.email && !portalUser.email) {
      await prisma.user.update({ where: { id: portalUser.id }, data: { email: body.email.toLowerCase() } });
    }
    return res.json({ activated: true, role: 'STUDENT_PARENT', name: student.name, school: await resolveSchoolBranding(school) });
  })
);

// publicUser re-exported for other routers that build responses
export { publicUser };
export const _internal = { getRedis };
