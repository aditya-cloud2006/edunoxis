import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { buildPageMeta, parsePagination } from '../lib/cache.js';
import { parseStrictBody } from '../lib/validation.js';
import { blockIfPasswordChangeRequired, requireAuth, requireRole, requireTenant } from '../middleware/auth.js';
import { buildSchoolObjectKey, createPresignedDownload, createPresignedUpload, MAX_FILE_BYTES } from '../lib/s3.js';
import { recordAudit } from '../lib/audit.js';

export const filesRouter = Router();

filesRouter.use(
  requireAuth,
  blockIfPasswordChangeRequired,
  requireTenant,
  requireRole('PRINCIPAL', 'CLERK', 'TEACHER', 'STUDENT_PARENT')
);

const presignSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  sizeBytes: z.number().int().min(1).max(MAX_FILE_BYTES),
  category: z.enum(['ASSIGNMENT', 'STUDENT_PHOTO', 'NOTICE']).default('ASSIGNMENT'),
});

filesRouter.post(
  '/presign-upload',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const body = parseStrictBody(presignSchema, req.body);
    if (body.category !== 'ASSIGNMENT' && req.auth!.role === 'STUDENT_PARENT') {
      throw new AppError(403, 'Students can only upload assignment attachments', 'FORBIDDEN');
    }

    const objectKey = buildSchoolObjectKey(schoolId, body.category, body.fileName);
    const { uploadUrl, headers } = await createPresignedUpload({
      objectKey,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });

    const file = await prisma.file.create({
      data: {
        schoolId,
        uploadedById: req.auth!.sub,
        category: body.category,
        fileName: body.fileName,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        objectKey,
        status: 'PENDING',
      },
    });

    await recordAudit({
      schoolId,
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'PRESIGN_UPLOAD',
      entity: 'File',
      entityId: file.id,
      meta: { category: body.category, mimeType: body.mimeType, sizeBytes: body.sizeBytes },
    });

    res.status(201).json({ file, uploadUrl, method: 'PUT', headers });
  })
);

filesRouter.post(
  '/:id/confirm',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    parseStrictBody(z.object({}), req.body, true);
    const existing = await prisma.file.findFirst({ where: { id: String(req.params.id), schoolId } });
    if (!existing) throw new AppError(404, 'File not found', 'NOT_FOUND');
    if (existing.uploadedById !== req.auth!.sub && req.auth!.role !== 'PRINCIPAL') {
      throw new AppError(403, 'Only the uploader can confirm this file', 'FORBIDDEN');
    }
    const file = await prisma.file.update({
      where: { id: existing.id },
      data: { status: 'READY' },
    });
    res.json({ file });
  })
);

filesRouter.get(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const file = await prisma.file.findFirst({ where: { id: String(req.params.id), schoolId } });
    if (!file) throw new AppError(404, 'File not found', 'NOT_FOUND');
    const downloadUrl = await createPresignedDownload(file.objectKey, file.fileName);
    res.json({ downloadUrl, file });
  })
);

filesRouter.get(
  '/',
  requireRole('PRINCIPAL', 'CLERK', 'TEACHER'),
  asyncHandler(async (req, res) => {
    const schoolId = req.tenantId!;
    const { page, limit, skip } = parsePagination(req.query, 50, 200);
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const where = { schoolId, ...(category ? { category } : {}) };
    const [total, files] = await Promise.all([
      prisma.file.count({ where }),
      prisma.file.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip }),
    ]);
    res.json({ files, pagination: buildPageMeta(total, page, limit) });
  })
);
