import { prisma } from './prisma.js';

export async function recordAudit(params: {
  schoolId?: string | null;
  actorId: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        schoolId: params.schoolId ?? null,
        actorId: params.actorId,
        actorRole: params.actorRole,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId ?? null,
        meta: (params.meta as object) ?? undefined,
      },
    });
  } catch {
    // Audit logging should not crash primary transaction responses if non-critical
  }
}
