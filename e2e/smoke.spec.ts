import crypto from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';

const DB_URL =
  process.env.E2E_DATABASE_URL ||
  process.env.TEST_DATABASE_URL ||
  'postgresql://schoolerp:schoolerp_dev_pass@localhost:5435/school_erp_test?schema=public';

process.env.DATABASE_URL = DB_URL;
process.env.DIRECT_URL = DB_URL;

let prisma: any;
const RZP_SECRET = process.env.RAZORPAY_KEY_SECRET || 'e2e_razorpay_secret_key';
const runId = crypto.randomBytes(3).toString('hex');
const PW = 'E2e-Pass-1234';

const superUsername = `e2esuper${runId}`;
const schoolCode = `E2E-${runId.toUpperCase()}`;
let schoolId = '';
let classId = '';
const teacherUsername = 't.e2e';
const accountantUsername = 'acc.e2e';
const guardianPhone = '9827990011';

const field = (page: Page, labelText: string) =>
  page.locator('.field').filter({ hasText: labelText }).locator('input, select, textarea').first();

test.beforeAll(async () => {
  const prismaMod = await import('../apps/api/src/lib/prisma.js');
  const secMod = await import('../apps/api/src/lib/security.js');
  prisma = prismaMod.prisma;
  const hash = await secMod.hashPassword(PW);
  const plan = await prisma.plan.upsert({
    where: { code: 'standard' },
    create: { code: 'standard', name: 'Standard', priceMonthly: 9999, studentLimit: 1000, features: ['Attendance', 'Fees'] },
    update: {},
  });

  await prisma.user.create({
    data: { role: 'SUPER_ADMIN', name: 'E2E Owner', username: superUsername, email: `${superUsername}@edunoxis.test`, passwordHash: hash },
  });

  const school = await prisma.school.create({
    data: {
      code: schoolCode,
      name: `E2E Campus ${runId}`,
      city: 'Indore',
      planId: plan.id,
      status: 'ACTIVE',
      expiryDate: new Date(Date.now() + 180 * 864e5),
    },
  });
  schoolId = school.id;

  const [, teacher] = await Promise.all([
    prisma.user.create({ data: { schoolId, role: 'PRINCIPAL', name: 'E2E Principal', username: 'principal', passwordHash: hash } }),
    prisma.user.create({ data: { schoolId, role: 'TEACHER', name: 'E2E Teacher', username: teacherUsername, subject: 'Maths', passwordHash: hash } }),
    prisma.user.create({ data: { schoolId, role: 'ACCOUNTANT', name: 'E2E Accountant', username: accountantUsername, passwordHash: hash } }),
  ]);

  const cls = await prisma.classSection.create({
    data: { schoolId, name: '6-A', classTeacherId: teacher.id },
  });
  classId = cls.id;
  await prisma.subjectAllocation.create({
    data: { schoolId, classId, subject: 'Maths', teacherId: teacher.id },
  });

  const s1 = await prisma.student.create({
    data: { schoolId, classId, admNo: `E1-${runId}`, name: 'Aarav E2E', roll: 1, guardianName: 'Parent E2E', guardianPhone },
  });
  await prisma.student.create({
    data: { schoolId, classId, admNo: `E2-${runId}`, name: 'Diya E2E', roll: 2, guardianName: 'Parent E2E', guardianPhone },
  });

  await prisma.feeInvoice.create({
    data: { schoolId, studentId: s1.id, month: 'November 2026', total: 4500, paid: 0, dueDate: '2026-11-30', status: 'DUE' },
  });
});

test.afterAll(async () => {
  await prisma?.$disconnect();
  const { disconnectRedis } = await import('../apps/api/src/lib/redis.js');
  await disconnectRedis();
});

test('Marketing preserves navbar, omits pricing section, and renders clean auth forms', async ({ page }) => {
  await page.goto('http://127.0.0.1:5187');
  await expect(page.locator('#pricing')).toHaveCount(0);
  await expect(page.locator('header, nav').first()).toBeVisible();
  await page.goto('http://127.0.0.1:5187/#/login');
  await expect(page.getByRole('button', { name: /Sign In as Teacher/i })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveValue('');
});

test('Super Admin logs in and sees one-time temp password when onboarding school', async ({ page }) => {
  await page.goto('http://127.0.0.1:5185');
  await field(page, 'Operator Username or Email').fill(superUsername);
  await field(page, 'Password').fill(PW);
  await page.getByRole('button', { name: /Sign In to Platform/i }).click();

  await expect(page.getByText('Platform Overview')).toBeVisible();
  await page.getByRole('link', { name: /Institutions/i }).click();
  await page.getByRole('button', { name: /\+ Onboard School/i }).click();
  await field(page, 'School Name').fill(`Spark E2E Academy ${runId}`);
  await field(page, 'City').fill('Bhopal');
  await page.getByRole('button', { name: /Create School & Issue Temp Password/i }).click();
  await expect(page.getByText('One-Time Temp Password')).toBeVisible();
});

test('School Admin RBAC hides Staff link for Accountant and Principal admits a student', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:5184');
  await field(page, 'School Code').fill(schoolCode);
  await field(page, 'Username').fill(accountantUsername);
  await field(page, 'Password').fill(PW);
  await page.getByRole('button', { name: /^Sign In$/i }).click();

  await expect(page.getByRole('link', { name: /Fees & Receipts/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Staff & Logins/i })).toHaveCount(0);

  const p2 = await context.newPage();
  await p2.goto('http://127.0.0.1:5184');
  await field(p2, 'School Code').fill(schoolCode);
  await field(p2, 'Username').fill('principal');
  await field(p2, 'Password').fill(PW);
  await p2.getByRole('button', { name: /^Sign In$/i }).click();

  await p2.getByRole('link', { name: /Students/i }).click();
  await p2.getByRole('button', { name: /\+ Admit Student/i }).click();
  await field(p2, 'Student Name').fill(`Meera E2E ${runId}`);
  await field(p2, 'Guardian Name').fill('Rakesh');
  await field(p2, 'Guardian Mobile (10 digits)').fill('9812345678');
  await p2.getByRole('button', { name: /Confirm Admission/i }).click();
  await expect(p2.getByRole('cell', { name: `Meera E2E ${runId}` })).toBeVisible();
});

test('Teacher marks attendance and assigns homework', async ({ page }) => {
  await page.goto('http://127.0.0.1:5186');
  await field(page, 'School Code').fill(schoolCode);
  await field(page, 'Teacher Username').fill(teacherUsername);
  await field(page, 'Password').fill(PW);
  await page.getByRole('button', { name: /^Sign In$/i }).click();

  await expect(page.getByText('Teacher Workspace')).toBeVisible();
  await page.getByRole('link', { name: /Mark Attendance/i }).click();
  await page.getByRole('button', { name: /Submit Attendance/i }).click();
  await expect(page.getByText(/Attendance saved/i)).toBeVisible();

  await page.getByRole('link', { name: /Homework/i }).click();
  await page.getByRole('button', { name: /\+ Assign Homework/i }).click();
  await field(page, 'Title').fill('Fractions Practice E2E');
  await page.getByRole('button', { name: /Publish Homework/i }).click();
  await expect(page.getByText('Fractions Practice E2E')).toBeVisible();
});

test('Student signs in via OTP, verifies NO fee amounts on Home, switches sibling, and completes Razorpay payment', async ({ page }) => {
  await page.route('**/checkout.razorpay.com/**', async (route) => {
    const body = `
      window.Razorpay = function(opts) {
        this.opts = opts;
        this.on = function() {};
        this.open = function() {
          window.__e2eOrderId = opts.order_id;
          window.__completeE2ePayment = function(payload) { opts.handler(payload); };
        };
      };
    `;
    await route.fulfill({ status: 200, contentType: 'application/javascript', body });
  });

  await page.goto('http://127.0.0.1:5183');
  await field(page, 'School Code').fill(schoolCode);
  await field(page, 'Registered Mobile (10 digits)').fill(guardianPhone);
  await page.getByRole('button', { name: /Send OTP/i }).click();
  await expect(field(page, 'Verification OTP')).toBeVisible();
  await field(page, 'Verification OTP').fill('1234');
  await page.getByRole('button', { name: /Verify & Enter Portal/i }).click();

  await expect(page.getByRole('heading', { name: /Aarav E2E/ })).toBeVisible();
  await expect(page.getByText('₹4,500')).toHaveCount(0);

  await page.getByLabel('Switch active child').selectOption({ label: 'Diya E2E (6-A)' });
  await expect(page.getByRole('heading', { name: /Diya E2E/ })).toBeVisible();
  await page.getByLabel('Switch active child').selectOption({ label: 'Aarav E2E (6-A)' });
  await expect(page.getByRole('heading', { name: /Aarav E2E/ })).toBeVisible();

  await page.getByRole('link', { name: /Fees & Receipts/i }).click();
  await expect(page.getByText('November 2026')).toBeVisible();

  const orderListener = page.waitForResponse((r) => r.url().includes('/api/v1/student/fees/') && r.url().endsWith('/order'));
  await page.getByRole('button', { name: /Pay Online/i }).first().click();
  const orderResp = await orderListener;
  const orderJson = await orderResp.json();
  const paymentId = `pay_e2e_${runId}`;
  const signature = crypto.createHmac('sha256', RZP_SECRET).update(`${orderJson.orderId}|${paymentId}`).digest('hex');

  await page.waitForFunction(() => typeof (window as any).__completeE2ePayment === 'function');
  await page.evaluate(
    ({ orderId, paymentId, signature }) => {
      (window as any).__completeE2ePayment({ razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature });
    },
    { orderId: orderJson.orderId, paymentId, signature }
  );

  await expect(page.getByText('PAID', { exact: true })).toBeVisible({ timeout: 10_000 });
});
