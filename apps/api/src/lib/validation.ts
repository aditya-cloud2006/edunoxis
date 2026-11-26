import { z } from 'zod';
import { prisma } from './prisma.js';
import { AppError } from './errors.js';

/**
 * Strictly parses an HTTP request body object, rejecting arrays, primitives,
 * and any unrecognized fields (anti-mass-assignment guard).
 */
export function parseStrictBody<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  rawBody: unknown,
  allowEmptyObject = false
): z.infer<z.ZodObject<T, 'strict'>> {
  const candidate = allowEmptyObject && (rawBody === undefined || rawBody === null) ? {} : rawBody;
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    throw new AppError(400, 'Request body must be a JSON object', 'VALIDATION_ERROR');
  }
  return schema.strict().parse(candidate);
}

/**
 * Verifies every supplied student ID exists within the caller's verified tenant school
 * (and optionally belongs to a specific class section).
 */
export async function assertStudentsInTenant(
  schoolId: string,
  studentIds: string[],
  classId?: string
): Promise<void> {
  const uniqueIds = [...new Set(studentIds.filter(Boolean))];
  if (!uniqueIds.length) return;
  const count = await prisma.student.count({
    where: {
      id: { in: uniqueIds },
      schoolId,
      ...(classId ? { classId } : {}),
    },
  });
  if (count !== uniqueIds.length) {
    throw new AppError(403, 'One or more students do not belong to this institution/class', 'TENANT_FK_MISMATCH');
  }
}

/**
 * Verifies every supplied staff/teacher ID belongs to the caller's verified tenant school.
 */
export async function assertStaffInTenant(schoolId: string, staffIds: string[]): Promise<void> {
  const uniqueIds = [...new Set(staffIds.filter(Boolean))];
  if (!uniqueIds.length) return;
  const count = await prisma.user.count({
    where: {
      id: { in: uniqueIds },
      schoolId,
      role: { not: 'STUDENT_PARENT' },
    },
  });
  if (count !== uniqueIds.length) {
    throw new AppError(403, 'One or more staff members do not belong to this institution', 'TENANT_FK_MISMATCH');
  }
}
