import type { InstitutionType, School, UserRole } from '@prisma/client';
import { prisma } from './prisma.js';
import { cacheDel, cacheGet, cacheSet } from './cache.js';
import { createPresignedDownload } from './s3.js';
import { env } from '../config/env.js';

export type PortalSlug = 'school-admin' | 'teacher' | 'student' | 'super-admin';

export interface InstitutionLabels {
  unit: string;
  unitPlural: string;
  section: string;
  unitSection: string;
  unitTeacher: string;
  learner: string;
  guardian: string;
}

export const BRANDING_TTL_SECONDS = 300;

export function labelsForInstitution(type?: InstitutionType | string | null): InstitutionLabels {
  if (type === 'COLLEGE') {
    return {
      unit: 'Course',
      unitPlural: 'Courses',
      section: 'Semester',
      unitSection: 'Course & Semester',
      unitTeacher: 'Faculty Advisor',
      learner: 'Student',
      guardian: 'Guardian',
    };
  }
  if (type === 'COACHING') {
    return {
      unit: 'Batch',
      unitPlural: 'Batches',
      section: 'Batch',
      unitSection: 'Course & Batch',
      unitTeacher: 'Batch Mentor',
      learner: 'Student',
      guardian: 'Guardian',
    };
  }
  return {
    unit: 'Class',
    unitPlural: 'Classes',
    section: 'Section',
    unitSection: 'Class & Section',
    unitTeacher: 'Class Teacher',
    learner: 'Student',
    guardian: 'Guardian',
  };
}

export function deriveShortName(name: string, code?: string): string {
  const words = String(name || '')
    .replace(/\(.*?\)/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w));
  if (words.length >= 2) {
    const initials = words
      .map((w) => w.replace(/[^A-Za-z0-9]/g, '').charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 5);
    if (initials.length >= 2) return initials;
  }
  const single = String(name || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  if (single.length >= 2) return single;
  const fallback = String(code || 'EDU').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
  return fallback || 'EDU';
}

function srgbToLinear(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Ensures white text (#FFFFFF) on top of brandColor achieves WCAG AA (>= 4.5:1) contrast. */
export function contrastRatioWithWhite(hex: string): number {
  const r = srgbToLinear(parseInt(hex.slice(1, 3), 16));
  const g = srgbToLinear(parseInt(hex.slice(3, 5), 16));
  const b = srgbToLinear(parseInt(hex.slice(5, 7), 16));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05);
}

export function isValidHexColor(hex?: string | null): boolean {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function normalizeSafeBrandColor(hex?: string | null): string | null {
  if (!hex || typeof hex !== 'string') return null;
  const trimmed = hex.trim().toLowerCase();
  if (!isValidHexColor(trimmed)) return null;
  return contrastRatioWithWhite(trimmed) >= 4.5 ? trimmed : null;
}

export function isSafeHttpsImageUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname) return false;
    if (/\.svgz?$/i.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function hasNoHtmlMarkup(value: string): boolean {
  return !/[<>]/.test(value);
}

export function landingForRole(role: UserRole | string): { portal: PortalSlug; path: string } {
  if (role === 'SUPER_ADMIN') return { portal: 'super-admin', path: '/' };
  if (role === 'TEACHER') return { portal: 'teacher', path: '/' };
  if (role === 'STUDENT_PARENT') return { portal: 'student', path: '/' };
  return { portal: 'school-admin', path: '/' };
}

export type SchoolBrandingSource = Pick<
  School,
  | 'id'
  | 'code'
  | 'name'
  | 'displayName'
  | 'shortName'
  | 'tagline'
  | 'logoFileId'
  | 'logoUrl'
  | 'institutionType'
  | 'brandColor'
  | 'city'
  | 'status'
>;

export function serializePublicBranding(s: SchoolBrandingSource, resolvedLogoUrl?: string | null) {
  const displayName = (s.displayName || '').trim() || s.name;
  const shortName = (s.shortName || '').trim() || deriveShortName(displayName, s.code);
  const logoUrl = resolvedLogoUrl !== undefined ? resolvedLogoUrl : isSafeHttpsImageUrl(s.logoUrl) ? s.logoUrl : null;
  const institutionType = s.institutionType || 'SCHOOL';

  return {
    id: s.id,
    code: s.code,
    name: s.name,
    displayName,
    shortName,
    tagline: s.tagline?.trim() || null,
    logoFileId: s.logoFileId || null,
    logoUrl,
    institutionType,
    brandColor: normalizeSafeBrandColor(s.brandColor),
    city: s.city,
    status: s.status,
    labels: labelsForInstitution(institutionType),
  };
}

export function serializePreloginPublicBranding(s: SchoolBrandingSource, resolvedLogoUrl?: string | null) {
  const full = serializePublicBranding(s, resolvedLogoUrl);
  return {
    code: full.code,
    displayName: full.displayName,
    shortName: full.shortName,
    tagline: full.tagline,
    logoUrl: full.logoUrl,
    institutionType: full.institutionType,
    brandColor: full.brandColor,
    labels: full.labels,
  };
}

export async function resolveLogoUrl(s: Pick<School, 'id' | 'logoFileId' | 'logoUrl'>): Promise<string | null> {
  if (s.logoFileId && env.s3Enabled) {
    const file = await prisma.file.findFirst({
      where: { id: s.logoFileId, schoolId: s.id, category: 'BRANDING', status: 'READY' },
      select: { objectKey: true, fileName: true },
    });
    if (file) {
      try {
        return await createPresignedDownload(file.objectKey, file.fileName, 900);
      } catch {
        // Fallback cleanly to stored URL or initials
      }
    }
  }
  return isSafeHttpsImageUrl(s.logoUrl) ? s.logoUrl!.trim() : null;
}

export async function resolveSchoolBranding(s: SchoolBrandingSource) {
  const key = `brand:id:${s.id}`;
  const cached = await cacheGet<ReturnType<typeof serializePublicBranding>>(key);
  if (cached) return cached;
  const logoUrl = await resolveLogoUrl(s);
  const serialized = serializePublicBranding(s, logoUrl);
  await cacheSet(key, serialized, BRANDING_TTL_SECONDS);
  return serialized;
}

export async function getPublicBrandingByCode(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;
  const cacheKey = `brand:code:${code}`;
  const cached = await cacheGet<ReturnType<typeof serializePreloginPublicBranding>>(cacheKey);
  if (cached) return cached;

  const school = await prisma.school.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      name: true,
      displayName: true,
      shortName: true,
      tagline: true,
      logoFileId: true,
      logoUrl: true,
      institutionType: true,
      brandColor: true,
      city: true,
      status: true,
    },
  });
  if (!school || school.status === 'SUSPENDED' || school.status === 'EXPIRED') {
    return null;
  }

  const logoUrl = await resolveLogoUrl(school);
  const publicPayload = serializePreloginPublicBranding(school, logoUrl);
  await cacheSet(cacheKey, publicPayload, BRANDING_TTL_SECONDS);
  return publicPayload;
}

export async function invalidateSchoolBrandingCache(schoolId: string, code?: string | null) {
  const keys = [`brand:id:${schoolId}`];
  let resolvedCode = code;
  if (!resolvedCode) {
    const row = await prisma.school.findUnique({ where: { id: schoolId }, select: { code: true } });
    resolvedCode = row?.code ?? null;
  }
  if (resolvedCode) keys.push(`brand:code:${resolvedCode.toUpperCase()}`);
  await cacheDel(...keys);
}
