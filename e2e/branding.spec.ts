import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

const DB_URL =
  process.env.E2E_DATABASE_URL ||
  process.env.TEST_DATABASE_URL ||
  'postgresql://schoolerp:schoolerp_dev_pass@localhost:5435/school_erp_test?schema=public';

process.env.DATABASE_URL = DB_URL;
process.env.DIRECT_URL = DB_URL;

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL }) });

const runId = Date.now().toString(36).slice(-5).toUpperCase();
const schoolACode = `SVM${runId}`;
const collegeBCode = `NEC${runId}`;
const PW = 'BrandE2e#1234';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

// 1x1 royal blue PNG crest for offline E2E https:// logo rendering
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAH0lEQVR42mNkYGD4z0ABYBw1gGE0DBhGwwCYGkZDAACX7Qf5l7v4fQAAAABJRU5ErkJggg==',
  'base64'
);

let schoolAId = '';
let collegeBId = '';

async function field(page, labelText) {
  return page.locator('.field', { has: page.locator('label', { hasText: labelText }) }).locator('input');
}

test.beforeAll(async () => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const plan =
    (await prisma.plan.findFirst({ where: { isActive: true } })) ||
    (await prisma.plan.upsert({
      where: { code: 'E2E_BRAND_PLAN' },
      update: {},
      create: {
        code: 'E2E_BRAND_PLAN',
        name: `E2E Brand Plan ${runId}`,
        priceMonthly: 2999,
        studentLimit: 500,
        features: ['branding'],
      },
    }));

  const schoolA = await prisma.school.create({
    data: {
      code: schoolACode,
      name: `Saraswati Vidya Mandir ${runId}`,
      displayName: 'Saraswati Vidya Mandir',
      shortName: 'SVM',
      tagline: 'Knowledge · Character · Excellence',
      institutionType: 'SCHOOL',
      city: 'Bhopal',
      planId: plan.id,
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 90 * 86_400_000),
    },
  });
  schoolAId = schoolA.id;

  const collegeB = await prisma.school.create({
    data: {
      code: collegeBCode,
      name: `Nalanda Engineering College ${runId}`,
      displayName: 'Nalanda Engineering College',
      shortName: 'NEC',
      tagline: 'Innovate & Lead',
      institutionType: 'COLLEGE',
      brandColor: '#1d4ed8',
      logoUrl: 'https://cdn.example.test/nec-crest.png',
      city: 'Bengaluru',
      planId: plan.id,
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 90 * 86_400_000),
    },
  });
  collegeBId = collegeB.id;

  const hash = await bcrypt.hash(PW, 6);
  const [, teacherA] = await Promise.all([
    prisma.user.create({
      data: { schoolId: schoolAId, role: 'PRINCIPAL', name: 'Sunita Rao', username: 'principal', passwordHash: hash },
    }),
    prisma.user.create({
      data: { schoolId: schoolAId, role: 'TEACHER', name: 'Rekha Soni', username: 't.rekha', subject: 'Maths', passwordHash: hash },
    }),
  ]);
  const clsA = await prisma.classSection.create({
    data: { schoolId: schoolAId, name: '6-A', classTeacherId: teacherA.id },
  });
  await prisma.student.create({
    data: {
      schoolId: schoolAId,
      classId: clsA.id,
      admNo: `STU-${runId}`,
      name: 'Priya Gupta',
      roll: 1,
      guardianName: 'Deepak Gupta',
      guardianPhone: '9827010685',
    },
  });

  const [, teacherB] = await Promise.all([
    prisma.user.create({
      data: { schoolId: collegeBId, role: 'PRINCIPAL', name: 'Dr. Kavita Menon', username: 'principal', passwordHash: hash },
    }),
    prisma.user.create({
      data: { schoolId: collegeBId, role: 'TEACHER', name: 'Prof. Arvind Rao', username: 'p.arvind', subject: 'Computer Science', passwordHash: hash },
    }),
  ]);
  await prisma.classSection.create({
    data: { schoolId: collegeBId, name: 'B.Tech CS Sem 1', classTeacherId: teacherB.id },
  });
});

test.afterAll(async () => {
  if (schoolAId) await prisma.school.delete({ where: { id: schoolAId } }).catch(() => {});
  if (collegeBId) await prisma.school.delete({ where: { id: collegeBId } }).catch(() => {});
  await prisma.$disconnect();
});

test('Marketing login redirects directly with branded splash, header branding, Principal edit, and College terminology', async ({ context }) => {
  // 1. Principal logs in from Marketing -> direct redirect -> School Admin splash & dashboard -> Branding Settings edit
  const p1 = await context.newPage();
  const errs = [];
  p1.on('pageerror', (e) => errs.push(String(e)));

  await p1.setViewportSize({ width: 1280, height: 820 });
  await p1.goto('http://127.0.0.1:5187/#/login?mode=institution');

  await (await field(p1, 'School Code')).fill(schoolACode);
  await expect(p1.getByTestId('prelogin-branding')).toContainText('Sign in to Saraswati Vidya Mandir');
  await p1.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-mkt-login.png') });

  await (await field(p1, 'Institution Username')).fill('principal');
  await (await field(p1, 'Password')).fill(PW);
  await p1.getByRole('button', { name: /Sign In as Institution/i }).click();

  // Direct landing on School Admin portal (5184) without intermediate manual launch click
  await p1.waitForURL(/127\.0\.0\.1:5184/, { timeout: 15_000 });
  await expect(p1.getByTestId('brand-splash')).toContainText('Saraswati Vidya Mandir');
  await expect(p1.getByTestId('brand-splash')).toContainText('Powered by Edunoxis');
  await p1.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-splash.png') });

  await p1.getByRole('button', { name: /Continue/i }).click();
  await expect(p1.getByTestId('header-school-branding')).toContainText('Saraswati Vidya Mandir');
  await expect(p1.locator('aside.side')).toContainText('Powered by Edunoxis');
  await expect(p1).toHaveTitle(/SVM - Admin Console/);
  await p1.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-school-dashboard.png') });

  // Refresh does not show splash again in the same session
  await p1.reload();
  await expect(p1.getByTestId('header-school-branding')).toContainText('Saraswati Vidya Mandir');
  await expect(p1.getByTestId('brand-splash')).toHaveCount(0);

  // Principal edits branding in Settings -> Branding & verifies persistence after refresh
  await p1.getByRole('link', { name: /Settings/i }).click();
  await (await field(p1, 'Display Name')).fill('SVM Heritage Campus');
  await (await field(p1, 'Tagline')).fill('Empowering Future Leaders');
  await p1.getByRole('button', { name: 'Royal Blue' }).click();
  await p1.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-settings.png') });
  await p1.getByRole('button', { name: 'Save Branding' }).click();
  await expect(p1.getByText('Institution branding updated')).toBeVisible({ timeout: 10_000 });

  await p1.reload();
  await expect(p1.getByTestId('header-school-branding')).toContainText('SVM Heritage Campus');

  // 2. Teacher logs in from Marketing -> lands directly on Teacher Portal (5186) with updated School A branding
  const pTeacher = await context.newPage();
  pTeacher.on('pageerror', (e) => errs.push(String(e)));
  await pTeacher.setViewportSize({ width: 1280, height: 820 });
  await pTeacher.goto('http://127.0.0.1:5187/#/login?mode=user');
  await (await field(pTeacher, 'School Code')).fill(schoolACode);
  await (await field(pTeacher, 'Teacher Username')).fill('t.rekha');
  await (await field(pTeacher, 'Password')).fill(PW);
  await pTeacher.getByRole('button', { name: /Sign In as Teacher/i }).click();

  await pTeacher.waitForURL(/127\.0\.0\.1:5186/, { timeout: 15_000 });
  await expect(pTeacher.getByTestId('header-school-branding')).toContainText('SVM Heritage Campus', { timeout: 10_000 });
  const tSplashBtn = pTeacher.getByTestId('brand-splash').getByRole('button', { name: /Continue/i });
  if (await tSplashBtn.count()) await tSplashBtn.click();
  await expect(pTeacher.getByTestId('brand-splash')).toHaveCount(0, { timeout: 5000 });
  await expect(pTeacher.locator('aside.side')).toContainText('Powered by Edunoxis');
  await pTeacher.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-teacher-dashboard.png') });

  // 3. Parent/Student logs in from Marketing -> lands directly on Student Portal (5183) with School A branding
  const pStudent = await context.newPage();
  pStudent.on('pageerror', (e) => errs.push(String(e)));
  await pStudent.setViewportSize({ width: 1280, height: 820 });
  await pStudent.goto('http://127.0.0.1:5187/#/login?mode=user');
  await (await field(pStudent, 'School Code')).fill(schoolACode);
  await pStudent.getByRole('button', { name: /Student \/ Parent/i }).click();
  await (await field(pStudent, 'Registered Mobile Number')).fill('9827010685');
  await pStudent.getByRole('button', { name: 'Send OTP' }).click();
  await expect(pStudent.getByLabel('OTP Verification Code').or(pStudent.locator('input[placeholder="Enter OTP"]'))).not.toHaveValue('', { timeout: 10_000 });
  await pStudent.getByRole('button', { name: /Sign In as Student/i }).click();

  await pStudent.waitForURL(/127\.0\.0\.1:5183/, { timeout: 15_000 });
  await expect(pStudent.getByTestId('header-school-branding')).toContainText('SVM Heritage Campus', { timeout: 10_000 });
  const sSplashBtn = pStudent.getByTestId('brand-splash').getByRole('button', { name: /Continue/i });
  if (await sSplashBtn.count()) await sSplashBtn.click();
  await expect(pStudent.getByTestId('brand-splash')).toHaveCount(0, { timeout: 5000 });
  await pStudent.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-student-dashboard.png') });

  // 4. Second institution (COLLEGE type + crest logo + #1d4ed8 brandColor) shows own branding & College terminology
  const pCollege = await context.newPage();
  pCollege.on('pageerror', (e) => errs.push(String(e)));
  await pCollege.route('https://cdn.example.test/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG })
  );
  await pCollege.setViewportSize({ width: 1280, height: 820 });
  await pCollege.goto('http://127.0.0.1:5187/#/login?mode=institution');
  await (await field(pCollege, 'School Code')).fill(collegeBCode);
  await expect(pCollege.getByTestId('prelogin-branding')).toContainText('Sign in to Nalanda Engineering College');
  await (await field(pCollege, 'Institution Username')).fill('principal');
  await (await field(pCollege, 'Password')).fill(PW);
  await pCollege.getByRole('button', { name: /Sign In as Institution/i }).click();

  await pCollege.waitForURL(/127\.0\.0\.1:5184/, { timeout: 15_000 });
  await expect(pCollege.getByTestId('header-school-branding')).toContainText('Nalanda Engineering College', { timeout: 10_000 });
  const cSplashBtn = pCollege.getByTestId('brand-splash').getByRole('button', { name: /Continue/i });
  if (await cSplashBtn.count()) await cSplashBtn.click();
  await expect(pCollege.getByTestId('brand-splash')).toHaveCount(0, { timeout: 5000 });
  await expect(pCollege.getByTestId('header-school-branding')).not.toContainText('SVM Heritage Campus');
  await expect(pCollege.locator('aside.side')).toContainText('Courses & Timetable');
  await expect(pCollege.locator('aside.side img[alt="Nalanda Engineering College logo"]')).toBeVisible();
  const cssRed = await pCollege.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--red').trim().toLowerCase());
  expect(cssRed).toBe('#1d4ed8');
  await pCollege.screenshot({ path: path.join(SCREENSHOT_DIR, 'branding-college-dashboard.png') });

  expect(errs).toEqual([]);
});
