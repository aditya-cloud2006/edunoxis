import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { invalidateSchoolAuthCache, requireAuth, requireRole, requireSuperAdminIp } from '../middleware/auth.js';
import { buildPageMeta, cacheDel, parsePagination } from '../lib/cache.js';
import { parseStrictBody } from '../lib/validation.js';
import { recordAudit } from '../lib/audit.js';
import { generatePassword, hashPassword } from '../lib/security.js';
import { nextSeq } from '../lib/sequence.js';
import {
  contrastRatioWithWhite,
  deriveShortName,
  hasNoHtmlMarkup,
  invalidateSchoolBrandingCache,
  isSafeHttpsImageUrl,
  isValidHexColor,
} from '../lib/branding.js';

export const superRouter = Router();

superRouter.use(requireSuperAdminIp, requireAuth, requireRole('SUPER_ADMIN'));

async function invoiceNo(tx: Parameters<typeof nextSeq>[0]) {
  const y = new Date().getFullYear();
  return `INV-${y}-${String(await nextSeq(tx, 'platform-invoice', String(y))).padStart(6, '0')}`;
}

function validateOptionalBrandingInput(input: {
  brandColor?: string | null;
  logoUrl?: string | null;
}) {
  if (input.brandColor) {
    const hex = input.brandColor.trim().toLowerCase();
    if (!isValidHexColor(hex) || contrastRatioWithWhite(hex) < 4.5) {
      throw new AppError(400, 'Brand color must be a valid hex (#RRGGBB) passing >= 4.5:1 white contrast', 'VALIDATION_ERROR');
    }
  }
  if (input.logoUrl && !isSafeHttpsImageUrl(input.logoUrl)) {
    throw new AppError(400, 'Logo URL must be an https:// non-SVG image link', 'VALIDATION_ERROR');
  }
}

const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(160).refine(hasNoHtmlMarkup, 'HTML characters not allowed'),
  displayName: z.string().trim().min(2).max(120).refine(hasNoHtmlMarkup, 'HTML characters not allowed').optional(),
  shortName: z.string().trim().min(1).max(16).refine(hasNoHtmlMarkup, 'HTML characters not allowed').optional(),
  tagline: z.string().trim().max(160).refine(hasNoHtmlMarkup, 'HTML characters not allowed').optional(),
  logoUrl: z.string().trim().max(500).optional(),
  institutionType: z.enum(['SCHOOL', 'COLLEGE', 'COACHING']).default('SCHOOL'),
  brandColor: z.string().trim().max(16).optional(),
  city: z.string().trim().default('-'),
  planName: z.string().trim().default('Standard'),
  adminName: z.string().trim().default('School Principal'),
  adminEmail: z.string().trim().email().optional(),
  status: z.enum(['TRIAL', 'ACTIVE', 'SUSPENDED', 'EXPIRED']).default('TRIAL'),
});

const updateSchoolSchema = z.object({
  name: z.string().trim().min(2).refine(hasNoHtmlMarkup, 'HTML characters not allowed').optional(),
  displayName: z.string().trim().min(2).max(120).refine(hasNoHtmlMarkup, 'HTML characters not allowed').nullable().optional(),
  shortName: z.string().trim().min(1).max(16).refine(hasNoHtmlMarkup, 'HTML characters not allowed').nullable().optional(),
  tagline: z.string().trim().max(160).refine(hasNoHtmlMarkup, 'HTML characters not allowed').nullable().optional(),
  logoUrl: z.string().trim().max(500).nullable().optional(),
  institutionType: z.enum(['SCHOOL', 'COLLEGE', 'COACHING']).optional(),
  brandColor: z.string().trim().max(16).nullable().optional(),
  city: z.string().trim().optional(),
  planName: z.string().trim().optional(),
  status: z.enum(['TRIAL', 'ACTIVE', 'SUSPENDED', 'EXPIRED']).optional(),
  expiryDate: z.string().datetime().optional(),
});

const updatePlanSchema = z.object({
  name: z.string().trim().min(2).optional(),
  priceMonthly: z.number().int().min(0).optional(),
  studentLimit: z.number().int().min(1).optional(),
  features: z.array(z.string().trim()).optional(),
});

const createInvoiceSchema = z.object({
  schoolId: z.string().min(1),
  planName: z.string().min(1),
  amount: z.number().int().min(0),
  status: z.enum(['PAID', 'OVERDUE']).default('PAID'),
});

superRouter.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [totalSchools, trialOrExpired, totalStudents, leadCount, paidRevenueAgg, schools, plans, recentInvoices, paidInvoices] =
      await Promise.all([
        prisma.school.count(),
        prisma.school.count({ where: { status: { not: 'ACTIVE' } } }),
        prisma.student.count(),
        prisma.leadDemoRequest.count(),
        prisma.subscriptionInvoice.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
        prisma.school.findMany({
          include: { plan: true, _count: { select: { students: true } } },
          orderBy: { createdAt: 'desc' },
          take: 25,
        }),
        prisma.plan.findMany({ orderBy: { priceMonthly: 'asc' } }),
        prisma.subscriptionInvoice.findMany({
          include: { school: { select: { name: true } } },
          orderBy: { issuedAt: 'desc' },
          take: 10,
        }),
        prisma.subscriptionInvoice.findMany({
          where: { status: 'PAID' },
          select: { amount: true, paidAt: true, issuedAt: true },
          orderBy: { issuedAt: 'asc' },
          take: 5000,
        }),
      ]);

    const totalRevenue = paidRevenueAgg._sum.amount ?? 0;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const byMonth = new Map<string, number>();
    for (const inv of paidInvoices) {
      const dt = inv.paidAt ?? inv.issuedAt;
      const key = `${months[dt.getUTCMonth()]} ${String(dt.getUTCFullYear()).slice(-2)}`;
      byMonth.set(key, (byMonth.get(key) ?? 0) + inv.amount);
    }
    const revenueByMonth = [...byMonth.entries()].slice(-6).map(([m, amt]) => ({ m, v: Math.round(amt / 1000) }));

    res.json({
      stats: { totalSchools, totalStudents, totalRevenue, trialOrExpired, leadCount },
      schools,
      plans,
      recentInvoices,
      revenueByMonth,
    });
  })
);

superRouter.get(
  '/schools',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
    const status = ['TRIAL', 'ACTIVE', 'SUSPENDED', 'EXPIRED'].includes(String(req.query.status)) ? (String(req.query.status) as 'ACTIVE') : undefined;
    const where = {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { city: { contains: q, mode: 'insensitive' as const } }, { code: { contains: q, mode: 'insensitive' as const } }] } : {}),
    };
    const [total, schools] = await Promise.all([
      prisma.school.count({ where }),
      prisma.school.findMany({
        where,
        include: { plan: true, _count: { select: { students: true, users: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip,
      }),
    ]);
    res.json({ schools, pagination: buildPageMeta(total, page, limit) });
  })
);

superRouter.post(
  '/schools',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(createSchoolSchema, req.body);
    validateOptionalBrandingInput(body);
    const plan = await prisma.plan.findFirst({ where: { name: body.planName } });
    if (!plan) throw new AppError(400, 'Plan not found', 'INVALID_PLAN');

    const prefix = body.name.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const tempPassword = generatePassword(14);
    const passwordHash = await hashPassword(tempPassword);

    let created: Awaited<ReturnType<typeof prisma.school.create>> | null = null;
    for (let attempt = 0; attempt < 6 && !created; attempt++) {
      const code = `${prefix}-${crypto.randomInt(1000, 10000)}`;
      try {
        created = await prisma.$transaction(async (tx) => {
          const displayName = body.displayName || body.name;
          const shortName = body.shortName ? body.shortName.toUpperCase() : deriveShortName(displayName, code);
          const school = await tx.school.create({
            data: {
              code,
              name: body.name,
              displayName,
              shortName,
              tagline: body.tagline || null,
              logoUrl: body.logoUrl || null,
              institutionType: body.institutionType,
              brandColor: body.brandColor ? body.brandColor.toLowerCase() : null,
              city: body.city,
              planId: plan.id,
              status: body.status,
              expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            },
            include: { plan: true },
          });
          await tx.user.create({
            data: { schoolId: school.id, role: 'PRINCIPAL', name: body.adminName, username: 'principal', email: body.adminEmail?.toLowerCase(), passwordHash, mustChangePassword: true },
          });
          await tx.subscriptionInvoice.create({
            data: { invoiceNo: await invoiceNo(tx), schoolId: school.id, planName: plan.name, amount: plan.priceMonthly, status: body.status === 'ACTIVE' ? 'PAID' : 'OVERDUE', paidAt: body.status === 'ACTIVE' ? new Date() : null },
          });
          return school;
        });
      } catch (e) {
        if ((e as { code?: string }).code !== 'P2002' || attempt === 5) throw e;
      }
    }
    if (!created) throw new AppError(503, 'Could not allocate a school code, retry', 'RETRY');

    await recordAudit({
      actorId: req.auth!.sub,
      actorRole: 'SUPER_ADMIN',
      action: 'CREATE_SCHOOL',
      entity: 'School',
      entityId: created.id,
      meta: { code: created.code },
    });

    // Initial Principal password is random, shown once, and must be changed at first sign-in.
    res.status(201).json({ school: created, credentials: { schoolCode: created.code, username: 'principal', tempPassword } });
  })
);

superRouter.patch(
  '/schools/:id',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(updateSchoolSchema, req.body);
    validateOptionalBrandingInput(body);
    let planId: string | undefined;
    if (body.planName) {
      const plan = await prisma.plan.findFirst({ where: { name: body.planName } });
      if (!plan) throw new AppError(400, 'Plan not found', 'INVALID_PLAN');
      planId = plan.id;
    }

    const school = await prisma.school.update({
      where: { id: String(req.params.id) },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.displayName !== undefined ? { displayName: body.displayName || undefined } : {}),
        ...(body.shortName !== undefined ? { shortName: body.shortName ? body.shortName.toUpperCase() : null } : {}),
        ...(body.tagline !== undefined ? { tagline: body.tagline || null } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl || null, ...(body.logoUrl ? { logoFileId: null } : {}) } : {}),
        ...(body.institutionType ? { institutionType: body.institutionType } : {}),
        ...(body.brandColor !== undefined ? { brandColor: body.brandColor ? body.brandColor.toLowerCase() : null } : {}),
        ...(body.city ? { city: body.city } : {}),
        ...(planId ? { planId } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.expiryDate ? { expiryDate: new Date(body.expiryDate) } : {}),
      },
      include: { plan: true },
    });

    await recordAudit({
      schoolId: school.id,
      actorId: req.auth!.sub,
      actorRole: 'SUPER_ADMIN',
      action: 'UPDATE_SCHOOL',
      entity: 'School',
      entityId: school.id,
    });
    await invalidateSchoolAuthCache(school.id);
    await invalidateSchoolBrandingCache(school.id, school.code);

    res.json({ school });
  })
);

superRouter.post(
  '/schools/:id/toggle-status',
  asyncHandler(async (req, res) => {
    const existing = await prisma.school.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) throw new AppError(404, 'School not found', 'NOT_FOUND');
    const nextStatus = existing.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';

    const school = await prisma.school.update({
      where: { id: existing.id },
      data: { status: nextStatus },
      include: { plan: true },
    });

    await recordAudit({
      schoolId: school.id,
      actorId: req.auth!.sub,
      actorRole: 'SUPER_ADMIN',
      action: nextStatus === 'ACTIVE' ? 'ACTIVATE_SCHOOL' : 'SUSPEND_SCHOOL',
      entity: 'School',
      entityId: school.id,
    });
    await invalidateSchoolAuthCache(school.id);
    await invalidateSchoolBrandingCache(school.id, school.code);

    res.json({ school });
  })
);

superRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    const plans = await prisma.plan.findMany({
      include: { _count: { select: { schools: true } } },
      orderBy: { priceMonthly: 'asc' },
    });
    res.json({ plans });
  })
);

superRouter.patch(
  '/plans/:id',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(updatePlanSchema, req.body);
    const plan = await prisma.plan.update({
      where: { id: String(req.params.id) },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.priceMonthly !== undefined ? { priceMonthly: body.priceMonthly } : {}),
        ...(body.studentLimit !== undefined ? { studentLimit: body.studentLimit } : {}),
        ...(body.features ? { features: body.features } : {}),
      },
    });
    await cacheDel('cache:plans');
    res.json({ plan });
  })
);

superRouter.get(
  '/payments',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const status = ['PAID', 'OVERDUE'].includes(String(req.query.status)) ? (String(req.query.status) as 'PAID') : undefined;
    const where = status ? { status } : {};
    const [total, payments] = await Promise.all([
      prisma.subscriptionInvoice.count({ where }),
      prisma.subscriptionInvoice.findMany({
        where,
        include: { school: { select: { id: true, name: true, code: true } } },
        orderBy: { issuedAt: 'desc' },
        take: limit,
        skip,
      }),
    ]);
    res.json({ payments, pagination: buildPageMeta(total, page, limit) });
  })
);

superRouter.post(
  '/payments',
  asyncHandler(async (req, res) => {
    const body = parseStrictBody(createInvoiceSchema, req.body);
    const school = await prisma.school.findUnique({ where: { id: body.schoolId }, select: { id: true } });
    if (!school) throw new AppError(404, 'Target school not found', 'NOT_FOUND');
    const invoice = await prisma.subscriptionInvoice.create({
      data: {
        invoiceNo: await invoiceNo(prisma),
        schoolId: body.schoolId,
        planName: body.planName,
        amount: body.amount,
        status: body.status,
        paidAt: body.status === 'PAID' ? new Date() : null,
      },
      include: { school: { select: { id: true, name: true } } },
    });
    res.status(201).json({ invoice });
  })
);

superRouter.post(
  '/payments/:id/mark-paid',
  asyncHandler(async (req, res) => {
    const r = await prisma.subscriptionInvoice.updateMany({ where: { id: String(req.params.id), status: { not: 'PAID' } }, data: { status: 'PAID', paidAt: new Date() } });
    if (!r.count) throw new AppError(409, 'Invoice not found or already paid', 'CONFLICT');
    await recordAudit({ actorId: req.auth!.sub, actorRole: 'SUPER_ADMIN', action: 'MARK_INVOICE_PAID', entity: 'SubscriptionInvoice', entityId: String(req.params.id) });
    res.json({ ok: true });
  })
);

superRouter.get(
  '/leads',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const [total, leads] = await Promise.all([prisma.leadDemoRequest.count(), prisma.leadDemoRequest.findMany({ orderBy: { createdAt: 'desc' }, take: limit, skip })]);
    res.json({ leads, pagination: buildPageMeta(total, page, limit) });
  })
);

superRouter.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, 100, 200);
    const schoolId = typeof req.query.schoolId === 'string' ? req.query.schoolId : undefined;
    const where = schoolId ? { schoolId } : {};
    const [total, logs] = await Promise.all([prisma.auditLog.count({ where }), prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip })]);
    res.json({ logs, pagination: buildPageMeta(total, page, limit) });
  })
);
