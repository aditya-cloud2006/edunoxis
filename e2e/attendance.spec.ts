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
const schoolCode = `ATT${runId}`;
const PW = 'AttE2ePass#123';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/screenshots');

function todayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function shiftIso(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

let schoolId = '';
let class6AId = '';
let class6BId = '';
let class7AId = '';

async function field(page, labelText) {
  return page.locator('.field', { has: page.locator('label', { hasText: labelText }) }).locator('input');
}

test.beforeAll(async () => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const today = todayIST();
  const yesterday = shiftIso(today, -1);

  const plan =
    (await prisma.plan.findFirst({ where: { isActive: true } })) ||
    (await prisma.plan.upsert({
      where: { code: 'E2E_PLAN' },
      update: {},
      create: {
        code: 'E2E_PLAN',
        name: `E2E Plan ${runId}`,
        priceMonthly: 2999,
        studentLimit: 500,
        features: ['attendance'],
      },
    }));

  const school = await prisma.school.create({
    data: {
      code: schoolCode,
      name: `E2E Attendance Academy ${runId}`,
      city: 'Jaipur',
      planId: plan.id,
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 90 * 86_400_000),
    },
  });
  schoolId = school.id;

  const hash = await bcrypt.hash(PW, 6);
  const teacher = await prisma.user.create({
    data: {
      schoolId,
      role: 'TEACHER',
      name: 'Priya Sharma',
      username: `teacher_${runId.toLowerCase()}`,
      subject: 'Mathematics',
      passwordHash: hash,
    },
  });
  await prisma.user.create({
    data: {
      schoolId,
      role: 'PRINCIPAL',
      name: 'Dr. Meera Nair',
      username: 'principal',
      passwordHash: hash,
    },
  });

  const [c6A, c6B, c7A] = await Promise.all([
    prisma.classSection.create({
      data: { schoolId, name: 'Class 6-A', classTeacherId: teacher.id },
    }),
    prisma.classSection.create({
      data: { schoolId, name: 'Class 6-B', classTeacherId: teacher.id },
    }),
    prisma.classSection.create({
      data: { schoolId, name: 'Class 7-A' },
    }),
  ]);
  class6AId = c6A.id;
  class6BId = c6B.id;
  class7AId = c7A.id;

  const [s1, s2, s3, s4] = await Promise.all([
    prisma.student.create({
      data: {
        schoolId,
        classId: class6AId,
        admNo: `A1-${runId}`,
        name: 'Rohan Verma',
        roll: 1,
        guardianName: 'Rajesh Verma',
        guardianPhone: '+919876543210',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class6AId,
        admNo: `A2-${runId}`,
        name: 'Ananya Gupta',
        roll: 2,
        guardianName: 'Sunita Gupta',
        guardianPhone: '+919876543211',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class6AId,
        admNo: `A3-${runId}`,
        name: 'Kabir Mehta',
        roll: 3,
        guardianName: 'Anil Mehta',
        guardianPhone: '+919876543212',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class6BId,
        admNo: `B1-${runId}`,
        name: 'Diya Joshi',
        roll: 1,
        guardianName: 'Kiran Joshi',
        guardianPhone: '+919876543213',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class6BId,
        admNo: `B2-${runId}`,
        name: 'Vihaan Rao',
        roll: 2,
        guardianName: 'Neha Rao',
        guardianPhone: '+919876543214',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class7AId,
        admNo: `C1-${runId}`,
        name: 'Ishaan Patel',
        roll: 1,
        guardianName: 'Suresh Patel',
        guardianPhone: '+919876543215',
      },
    }),
    prisma.student.create({
      data: {
        schoolId,
        classId: class7AId,
        admNo: `C2-${runId}`,
        name: 'Mira Iyer',
        roll: 2,
        guardianName: 'Lakshmi Iyer',
        guardianPhone: '+919876543216',
      },
    }),
  ]);

  await prisma.leaveRequest.create({
    data: {
      schoolId,
      kind: 'STUDENT',
      studentId: s3.id,
      leaveType: 'SICK',
      fromDate: today,
      toDate: today,
      reason: 'Fever',
      status: 'APPROVED',
    },
  });

  // Today: Class 6-A marked (2P, 1A), Class 6-B partial (1 of 2), Class 7-A unmarked
  // Yesterday: Class 6-A marked (3P) for trend + heatmap
  await prisma.attendanceRecord.createMany({
    data: [
      { schoolId, classId: class6AId, studentId: s1.id, date: today, status: 'PRESENT', markedById: teacher.id },
      { schoolId, classId: class6AId, studentId: s2.id, date: today, status: 'PRESENT', markedById: teacher.id },
      { schoolId, classId: class6AId, studentId: s3.id, date: today, status: 'ABSENT', markedById: teacher.id },
      { schoolId, classId: class6BId, studentId: s4.id, date: today, status: 'PRESENT', markedById: teacher.id },
      { schoolId, classId: class6AId, studentId: s1.id, date: yesterday, status: 'PRESENT', markedById: teacher.id },
      { schoolId, classId: class6AId, studentId: s2.id, date: yesterday, status: 'PRESENT', markedById: teacher.id },
      { schoolId, classId: class6AId, studentId: s3.id, date: yesterday, status: 'PRESENT', markedById: teacher.id },
    ],
  });
});

test.afterAll(async () => {
  if (schoolId) {
    await prisma.school.delete({ where: { id: schoolId } }).catch(() => {});
  }
  await prisma.$disconnect();
});

test('Principal whole-school attendance overview, filters, drawer edit, mobile 360px, light & dark', async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedResponses = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
  });

  await page.setViewportSize({ width: 1280, height: 820 });
  await page.goto('http://127.0.0.1:5184');
  await (await field(page, 'School Code')).fill(schoolCode);
  await (await field(page, 'Username')).fill('principal');
  await (await field(page, 'Password')).fill(PW);
  await page.getByRole('button', { name: /^Sign In$/i }).click();

  await expect(page.getByRole('link', { name: /Attendance/i })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('link', { name: /Attendance/i }).click();

  await expect(page.getByRole('heading', { name: 'Attendance' })).toBeVisible();
  await expect(page.getByText(/1 of 3 classes have marked attendance/i)).toBeVisible();
  await expect(page.locator('.att-table-desktop')).toContainText('Class 6-A');
  await expect(page.locator('.att-table-desktop')).toContainText('Class 6-B');
  await expect(page.locator('.att-table-desktop')).toContainText('Class 7-A');

  // Ensure we start in Light mode, capture light screenshot, then test Dark mode toggle
  const currentTheme = await page.locator('html').getAttribute('data-theme');
  if (currentTheme === 'dark') {
    await page.getByRole('button', { name: 'Toggle color theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  }
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'attendance-desktop-light.png'), fullPage: true });

  // Switch to Dark mode and capture screenshot
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'attendance-desktop-dark.png'), fullPage: true });

  // Switch back to Light mode for drawer check
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Filter by "Not marked yet"
  await page.getByRole('button', { name: 'Not marked yet' }).click();
  await expect(page.locator('.att-table-desktop')).toContainText('Class 7-A');
  await expect(page.locator('.att-table-desktop')).not.toContainText('Class 6-A');

  // Reset filter to All and open Class 6-A detail drawer
  await page.getByRole('button', { name: /^All$/ }).click();
  await page.locator('.att-table-desktop tbody tr', { hasText: 'Class 6-A' }).click();

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('Kabir Mehta');
  await expect(drawer).toContainText('Approved leave: Fever');
  await expect(drawer.locator('a[href="tel:+919876543212"]')).toBeVisible();

  // Absent student (Kabir Mehta) must appear before Present students
  const firstStudentText = await drawer.locator('.list-item').first().textContent();
  expect(firstStudentText).toContain('Kabir Mehta');

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'attendance-drawer-light.png') });

  // Principal edits attendance inside drawer with confirmation modal
  await drawer.getByRole('button', { name: 'Edit attendance' }).click();
  await drawer.getByRole('button', { name: 'Review & Save Attendance' }).click();
  const confirmModal = page.locator('.modal');
  await expect(confirmModal).toContainText('Confirm Attendance Update');
  await confirmModal.getByRole('button', { name: 'Confirm & Save' }).click();
  await expect(drawer.getByRole('button', { name: 'Edit attendance' })).toBeVisible({ timeout: 10_000 });
  await drawer.getByRole('button', { name: /Close/i }).click();

  // Check Absent Today tab
  await page.getByRole('tab', { name: /Absent Today/i }).click();
  await expect(page.getByText('Kabir Mehta')).toBeVisible();
  await expect(page.getByRole('button', { name: /Download absent list/i })).toBeVisible();

  // Check Trends & Month Map tab
  await page.getByRole('tab', { name: /Trends & Month Map/i }).click();
  await expect(page.getByRole('img', { name: /Daily attendance trend chart/i })).toBeVisible();
  await expect(page.locator('.att-heatmap')).toBeVisible();

  // Back to All Classes + Dark mode + 360px Mobile responsiveness check
  await page.getByRole('tab', { name: /All Classes/i }).click();
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.locator('.att-cards-mobile')).toBeVisible();
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);

  await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'attendance-mobile-dark.png'), fullPage: true });

  expect(pageErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
