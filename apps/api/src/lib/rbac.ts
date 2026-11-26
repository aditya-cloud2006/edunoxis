import type { UserRole } from '@prisma/client';
import { requireRole } from '../middleware/auth.js';

/** Who may do what inside a school. PRINCIPAL is implicitly allowed everywhere. */
export const can = {
  students: (...extra: UserRole[]) => requireRole('PRINCIPAL', ...extra),
  readStudents: requireRole('PRINCIPAL', 'CLERK', 'ACCOUNTANT', 'LIBRARIAN'),
  writeStudents: requireRole('PRINCIPAL', 'CLERK'),
  academics: requireRole('PRINCIPAL', 'CLERK'),
  fees: requireRole('PRINCIPAL', 'ACCOUNTANT'),
  library: requireRole('PRINCIPAL', 'LIBRARIAN'),
  principalOnly: requireRole('PRINCIPAL'),
  comms: requireRole('PRINCIPAL', 'CLERK'),
};
