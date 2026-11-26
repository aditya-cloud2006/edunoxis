import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import { signAuthToken, verifyAuthToken, requireRole, requireTenant } from '../src/middleware/auth.js';
import { buildPageMeta, parsePagination } from '../src/lib/cache.js';
import { parseStrictBody } from '../src/lib/validation.js';
import { z } from 'zod';

test('JWT signing and verification preserves multi-tenant schoolId and role claims', () => {
  const token = signAuthToken({
    sub: 'user-123',
    role: 'PRINCIPAL',
    schoolId: 'school-svm-01',
    studentId: null,
    name: 'Sunita Rao',
  });

  const decoded = verifyAuthToken(token);
  assert.equal(decoded.sub, 'user-123');
  assert.equal(decoded.role, 'PRINCIPAL');
  assert.equal(decoded.schoolId, 'school-svm-01');
  assert.equal(decoded.studentId, null);
});

test('requireRole blocks unauthorized roles with 403', () => {
  const guard = requireRole('SUPER_ADMIN');
  const req = {
    auth: { sub: 'u1', role: 'TEACHER', schoolId: 's1', studentId: null, name: 'Teacher' },
  } as unknown as Request;

  let captured: unknown = null;
  const next = ((err?: unknown) => {
    captured = err ?? null;
  }) as NextFunction;

  guard(req, {} as Response, next);
  assert.ok(captured instanceof Error);
  assert.equal((captured as { statusCode: number }).statusCode, 403);
});

test('requireTenant rejects sessions without schoolId', () => {
  const req = {
    auth: { sub: 'owner', role: 'SUPER_ADMIN', schoolId: null, studentId: null, name: 'Owner' },
  } as unknown as Request;

  let captured: unknown = null;
  const next = ((err?: unknown) => {
    captured = err ?? null;
  }) as NextFunction;

  requireTenant(req, {} as Response, next);
  assert.ok(captured instanceof Error);
  assert.equal((captured as { statusCode: number }).statusCode, 403);
});

test('requireTenant attaches verified schoolId onto req.tenantId', () => {
  const req = {
    auth: { sub: 't1', role: 'TEACHER', schoolId: 'tenant-abc', studentId: null, name: 'Rajni' },
  } as unknown as Request;

  let captured: unknown = null;
  const next = ((err?: unknown) => {
    captured = err ?? null;
  }) as NextFunction;

  requireTenant(req, {} as Response, next);
  assert.equal(captured, null);
  assert.equal(req.tenantId, 'tenant-abc');
});

test('parsePagination bounds page and clamps huge limits to prevent OOM', () => {
  const safe = parsePagination({ page: '2', limit: '999999' }, 50, 200);
  assert.equal(safe.page, 2);
  assert.equal(safe.limit, 200);
  assert.equal(safe.skip, 200);

  const fallback = parsePagination({ page: '-5', limit: '0' }, 50, 200);
  assert.equal(fallback.page, 1);
  assert.equal(fallback.limit, 50);
  assert.equal(fallback.skip, 0);

  const meta = buildPageMeta(450, 2, 200);
  assert.equal(meta.totalPages, 3);
});

test('parseStrictBody rejects unknown/tampered fields, arrays, and primitives', () => {
  const schema = z.object({
    name: z.string().min(2),
    mode: z.enum(['UPI', 'Cash']).default('UPI'),
  });

  const ok = parseStrictBody(schema, { name: 'Priya' });
  assert.equal(ok.name, 'Priya');
  assert.equal(ok.mode, 'UPI');

  assert.throws(() => parseStrictBody(schema, { name: 'Priya', schoolId: 'victim', role: 'SUPER_ADMIN' }));
  assert.throws(() => parseStrictBody(schema, ['bad-array']));
  assert.throws(() => parseStrictBody(schema, 'primitive'));
  assert.throws(() => parseStrictBody(schema, null));

  const optSchema = z.object({ mode: z.enum(['UPI']).default('UPI') });
  assert.equal(parseStrictBody(optSchema, undefined, true).mode, 'UPI');
});
