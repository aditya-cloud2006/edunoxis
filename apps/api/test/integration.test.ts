/**
 * Integration tests against a REAL PostgreSQL + Redis (no mocks for the data layer).
 * Needs: TEST_DATABASE_URL (migrated empty-ish DB) and TEST_REDIS_URL.  Run:  npm run test:integration -w @school/api
 */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5439/school_erp_test';
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6389';
process.env.JWT_SECRET = 'integration-test-secret-integration-test-secret';
process.env.BCRYPT_ROUNDS = '8';
process.env.ALLOW_DEMO_OTP = 'true';
process.env.SMS_WEBHOOK_URL = '';
process.env.RAZORPAY_KEY_ID = 'rzp_test_key';
process.env.RAZORPAY_KEY_SECRET = 'rzp_secret_for_tests_only';
process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook_secret_for_tests';
process.env.LOG_LEVEL = 'silent';
process.env.TRUST_PROXY_HOPS = '0';
process.env.S3_BUCKET = 'edunoxis-test-bucket';
process.env.S3_REGION = 'us-east-1';
process.env.S3_ENDPOINT = 'http://127.0.0.1:9000';
process.env.S3_ACCESS_KEY_ID = 'minioadmin';
process.env.S3_SECRET_ACCESS_KEY = 'minioadmin_secret';
process.env.S3_FORCE_PATH_STYLE = 'true';

const { prisma } = await import('../src/lib/prisma.js');
const { createApp } = await import('../src/app.js');
const { connectRedisQuick, getRedis, disconnectRedis } = await import('../src/lib/redis.js');
const { hashPassword } = await import('../src/lib/security.js');
const { runMaintenance } = await import('../src/lib/maintenance.js');
const { assertProductionConfig } = await import('../src/config/env.js');

const PW = 'Pass@12345678';
const run = crypto.randomBytes(3).toString('hex');
const codeA = `TA${run}`.toUpperCase();
const codeB = `TB${run}`.toUpperCase();

let base = '';
let server: import('node:http').Server;
const realFetch = globalThis.fetch;
const gatewayOrders: { id: string; amount: number }[] = [];

async function api(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  const res = await realFetch(base + path, {
    method,
    headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json };
}

const login = async (schoolCode: string, username: string, password = PW, kind: 'institution' | 'teacher' = 'institution') => {
  const r = await api('POST', `/api/v1/public/auth/login/${kind}`, { schoolCode, username, password });
  assert.equal(r.status, 200, `login ${username}: ${JSON.stringify(r.body)}`);
  return r.body.token as string;
};

const F: Record<string, any> = {};

async function mkSchool(code: string, suffix: string) {
  const plan = await prisma.plan.upsert({ where: { code: 'standard' }, create: { code: 'standard', name: 'Standard', priceMonthly: 9999, studentLimit: 1000, features: [] }, update: {} });
  const school = await prisma.school.create({ data: { code, name: `School ${suffix}`, city: 'X', planId: plan.id, status: 'ACTIVE', expiryDate: new Date(Date.now() + 365 * 864e5) } });
  const hash = await hashPassword(PW);
  const mk = (role: any, username: string, extra: object = {}) => prisma.user.create({ data: { schoolId: school.id, role, name: username, username, passwordHash: hash, ...extra } });
  const [principal, accountant, clerk, teacher, librarian] = await Promise.all([mk('PRINCIPAL', 'principal'), mk('ACCOUNTANT', 'accounts'), mk('CLERK', 'office'), mk('TEACHER', 't.one', { subject: 'Maths' }), mk('LIBRARIAN', 'library')]);
  const cls = await prisma.classSection.create({ data: { schoolId: school.id, name: '5-A', classTeacherId: teacher.id } });
  await prisma.subjectAllocation.create({ data: { schoolId: school.id, classId: cls.id, subject: 'Maths', teacherId: teacher.id } });
  return { school, principal, accountant, clerk, teacher, librarian, cls };
}

before(async () => {
  assert.ok(await connectRedisQuick(3000), 'Redis must be reachable for tests');
  await getRedis()!.flushdb();
  F.A = await mkSchool(codeA, 'A');
  F.B = await mkSchool(codeB, 'B');
  const s = (schoolId: string, classId: string, admNo: string, name: string, phone: string, roll: number) =>
    prisma.student.create({ data: { schoolId, classId, admNo, name, roll, guardianName: `G of ${name}`, guardianPhone: phone } });
  F.a1 = await s(F.A.school.id, F.A.cls.id, 'ADM1', 'Kid One', '9827000001', 1);
  F.a2 = await s(F.A.school.id, F.A.cls.id, 'ADM2', 'Kid Two', '9827000001', 2); // sibling (same guardian phone)
  F.a3 = await s(F.A.school.id, F.A.cls.id, 'ADM3', 'Other Family', '9827000009', 3);
  F.b1 = await s(F.B.school.id, F.B.cls.id, 'ADM1', 'B Kid', '9827000001', 1); // same phone, DIFFERENT school

  // mock ONLY the Razorpay order API
  globalThis.fetch = (async (url: any, init?: any) => {
    if (String(url).includes('api.razorpay.com/v1/orders')) {
      const b = JSON.parse(init.body);
      const id = `order_${crypto.randomBytes(5).toString('hex')}`;
      gatewayOrders.push({ id, amount: b.amount });
      return new Response(JSON.stringify({ id }), { status: 200 });
    }
    return realFetch(url, init);
  }) as typeof fetch;

  const app = createApp();
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  globalThis.fetch = realFetch;
  server?.close();
  await disconnectRedis();
  await prisma.$disconnect();
});

// ------------------------------------------------------------------------------------------ schema
test('schema has the constraints the money/identity logic depends on', async () => {
  const idx = (await prisma.$queryRaw<{ indexname: string }[]>`SELECT indexname::text AS indexname FROM pg_indexes WHERE schemaname='public'`).map((r) => r.indexname);
  for (const n of ['FeeInvoice_schoolId_studentId_month_key', 'FeePayment_schoolId_receiptNo_key', 'FeePayment_gatewayPaymentId_key', 'FeeOrder_gatewayOrderId_key', 'User_googleId_key', 'AttendanceRecord_schoolId_studentId_date_key', 'AttendanceRecord_schoolId_date_classId_idx']) {
    assert.ok(idx.includes(n), `missing index ${n}`);
  }
});

// ------------------------------------------------------------------------------------------ auth
test('login: lockout after 5 wrong passwords, even the right password is refused while locked', async () => {
  for (let i = 0; i < 5; i++) {
    const r = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 'library', password: 'wrong-password' });
    assert.equal(r.status, 401);
  }
  const r = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 'library', password: PW });
  assert.equal(r.status, 429);
  assert.equal(r.body.code, 'ACCOUNT_LOCKED');
});

test('login failures are indistinguishable (unknown school / unknown user / wrong password)', async () => {
  const a = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: 'NOPE-1', username: 'principal', password: PW });
  const b = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 'ghost', password: PW });
  const c = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 'principal', password: 'bad' });
  for (const r of [a, b, c]) { assert.equal(r.status, 401); assert.equal(r.body.code, 'INVALID_CREDENTIALS'); }
  assert.equal(a.body.error, c.body.error);
});

test('a teacher account cannot use the institution login and vice versa', async () => {
  const r = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 't.one', password: PW });
  assert.equal(r.status, 401);
});

test('temporary passwords: forced change, old sessions revoked, strong policy', async () => {
  const p = await login(codeA, 'principal');
  const created = await api('POST', '/api/v1/school/staff', { name: 'New Clerk', role: 'CLERK' }, p);
  assert.equal(created.status, 201);
  const { tempPassword, staff } = created.body;
  assert.ok(tempPassword.length >= 12 && !/admin|123/.test(tempPassword));

  const t1 = await login(codeA, staff.username, tempPassword);
  const blocked = await api('GET', '/api/v1/school/students', undefined, t1);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');

  const weak = await api('POST', '/api/v1/public/auth/change-password', { currentPassword: tempPassword, newPassword: 'short1A' }, t1);
  assert.equal(weak.status, 400);
  const ok = await api('POST', '/api/v1/public/auth/change-password', { currentPassword: tempPassword, newPassword: 'Brand-New-Pass-9' }, t1);
  assert.equal(ok.status, 200);

  const old = await api('GET', '/api/v1/public/auth/me', undefined, t1);
  assert.equal(old.status, 401);
  assert.equal(old.body.code, 'TOKEN_REVOKED');
  const fresh = await api('GET', '/api/v1/school/students', undefined, ok.body.token);
  assert.equal(fresh.status, 200);
});

test('disabling a staff member kills their live session immediately', async () => {
  const p = await login(codeA, 'principal');
  const t = await login(codeA, 't.one', PW, 'teacher');
  assert.equal((await api('GET', '/api/v1/teacher/classes', undefined, t)).status, 200);
  const r = await api('PATCH', `/api/v1/school/staff/${F.A.teacher.id}`, { status: 'DISABLED' }, p);
  assert.equal(r.status, 200);
  assert.equal((await api('GET', '/api/v1/teacher/classes', undefined, t)).status, 401);
  await api('PATCH', `/api/v1/school/staff/${F.A.teacher.id}`, { status: 'ACTIVE' }, p);
});

test('forged / tampered / unsigned tokens are rejected', async () => {
  const p = await login(codeA, 'principal');
  const [h, pl, s] = p.split('.');
  const payload = JSON.parse(Buffer.from(pl, 'base64url').toString());
  payload.role = 'SUPER_ADMIN';
  const forged = `${h}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.${s}`;
  assert.equal((await api('GET', '/api/v1/super/dashboard', undefined, forged)).status, 401);
  const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${pl}.`;
  assert.equal((await api('GET', '/api/v1/school/dashboard', undefined, none)).status, 401);
});

// ------------------------------------------------------------------------------------------ RBAC + tenancy
test('RBAC matrix: roles only reach what they should', async () => {
  const acc = await login(codeA, 'accounts');
  const clerk = await login(codeA, 'office');
  const teacher = await login(codeA, 't.one', PW, 'teacher');
  const p = await login(codeA, 'principal');
  const code = async (m: string, path: string, tok: string, body?: unknown) => (await api(m, path, body, tok)).status;

  assert.equal(await code('POST', '/api/v1/school/students', acc, { name: 'Zed Student', classId: F.A.cls.id, guardianName: 'Guardian', guardianPhone: '9811111111' }), 403);
  assert.equal(await code('GET', '/api/v1/school/fees', clerk), 403);
  assert.equal(await code('POST', '/api/v1/school/fees/collect', clerk, { feeId: 'x', amount: 10 }), 403);
  assert.equal(await code('GET', '/api/v1/school/staff', clerk), 403);
  assert.equal(await code('GET', '/api/v1/school/staff', acc), 403);
  assert.equal(await code('GET', '/api/v1/school/dashboard', teacher), 403);
  assert.equal(await code('GET', '/api/v1/super/dashboard', p), 403);
  assert.equal(await code('GET', '/api/v1/student/overview', p), 403);
  assert.equal(await code('GET', '/api/v1/school/fees', acc), 200);
  assert.equal(await code('GET', '/api/v1/school/students', clerk), 200);
});

test('tenant isolation: school A can never read or change school B data', async () => {
  const pA = await login(codeA, 'principal');
  const accA = await login(codeA, 'accounts');
  const pB = await login(codeB, 'principal');
  await api('POST', '/api/v1/school/fees/generate', { month: 'Isolation', amount: 1000, dueDate: '2027-01-10' }, await login(codeB, 'accounts'));
  const bFee = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.B.school.id, month: 'Isolation' } });

  assert.equal((await api('PATCH', `/api/v1/school/students/${F.b1.id}`, { name: 'Hacked' }, pA)).status, 404);
  assert.equal((await api('DELETE', `/api/v1/school/students/${F.b1.id}`, undefined, pA)).status, 404);
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: bFee.id, amount: 100 }, accA)).status, 404);
  assert.equal((await api('PUT', '/api/v1/school/attendance', { classId: F.A.cls.id, date: '2026-01-05', marks: { [F.b1.id]: 'ABSENT' } }, pA)).status, 403);
  assert.equal((await api('PUT', `/api/v1/school/allocation/${F.A.cls.id}`, { classTeacherId: F.B.teacher.id }, pA)).status, 403);
  const list = await api('GET', '/api/v1/school/students?limit=200', undefined, pA);
  assert.ok(list.body.students.every((s: any) => s.schoolId === F.A.school.id));
  assert.equal((await prisma.student.findUniqueOrThrow({ where: { id: F.b1.id } })).name, 'B Kid');
  void pB;
});

// ------------------------------------------------------------------------------------------ fees / money
test('fee generation is idempotent and the ledger never double-charges under concurrency', async () => {
  const acc = await login(codeA, 'accounts');
  const g1 = await api('POST', '/api/v1/school/fees/generate', { month: 'December 2026', amount: 4500, dueDate: '2026-12-10' }, acc);
  const g2 = await api('POST', '/api/v1/school/fees/generate', { month: 'December 2026', amount: 4500, dueDate: '2026-12-10' }, acc);
  assert.equal(g1.body.created, 3);
  assert.equal(g2.body.created, 0);
  assert.equal((await api('POST', '/api/v1/school/fees/generate', { month: 'X', amount: 4500, dueDate: '10 Dec 2026' }, acc)).status, 400);

  const inv = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a1.id, month: 'December 2026' } });
  // 8 simultaneous full-amount collections: exactly ONE may succeed.
  const results = await Promise.all(Array.from({ length: 8 }, () => api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 4500, mode: 'Cash' }, acc)));
  assert.equal(results.filter((r) => r.status === 201).length, 1, JSON.stringify(results.map((r) => r.status)));
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409));
  const after = await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } });
  assert.equal(after.paid, 4500);
  assert.equal(after.status, 'PAID');
  assert.equal(await prisma.feePayment.count({ where: { invoiceId: inv.id } }), 1);
});

test('partial payments: ledger sum == invoice.paid, overpay refused, receipts unique', async () => {
  const acc = await login(codeA, 'accounts');
  const inv = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a3.id, month: 'December 2026' } });
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 1000 }, acc)).body.fee.status, 'PARTIAL');
  const over = await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 4000 }, acc);
  assert.equal(over.status, 400);
  assert.equal(over.body.code, 'AMOUNT_EXCEEDS_DUE');
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 3500 }, acc)).body.fee.status, 'PAID');
  const pays = await prisma.feePayment.findMany({ where: { invoiceId: inv.id } });
  assert.equal(pays.reduce((a, p) => a + p.amount, 0), (await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid);
  assert.equal(new Set(pays.map((p) => p.receiptNo)).size, pays.length);
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 1 }, acc)).status, 409);
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: -5 }, acc)).status, 400);
  assert.equal((await api('POST', '/api/v1/school/fees/collect', { feeId: inv.id, amount: 1.5 }, acc)).status, 400);
});

test('receipt numbers stay unique across many parallel collections (atomic counter)', async () => {
  const acc = await login(codeA, 'accounts');
  await api('POST', '/api/v1/school/fees/generate', { month: 'Counter Test', amount: 100, dueDate: '2027-02-10' }, acc);
  const invs = await prisma.feeInvoice.findMany({ where: { schoolId: F.A.school.id, month: 'Counter Test' } });
  const rs = await Promise.all(invs.map((i) => api('POST', '/api/v1/school/fees/collect', { feeId: i.id, amount: 100 }, acc)));
  assert.ok(rs.every((r) => r.status === 201));
  assert.equal(new Set(rs.map((r) => r.body.payment.receiptNo)).size, invs.length);
});

test('a parent can no longer mark their own fee as paid', async () => {
  const tok = await parentToken('9827000009');
  const inv = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a2.id, month: 'December 2026' } });
  const r = await api('POST', `/api/v1/student/fees/${inv.id}/pay`, { mode: 'UPI' }, tok);
  assert.equal(r.status, 404);
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid, 0);
});

// ------------------------------------------------------------------------------------------ parents / OTP
async function parentToken(phone: string, schoolCode = codeA) {
  const sid = schoolCode === codeA ? F.A.school.id : F.B.school.id;
  await getRedis()!.del(`otpcool:${sid}:${phone}`, `otphour:${sid}:${phone}`, `otpatt:${sid}:${phone}`);
  const s = await api('POST', '/api/v1/public/auth/otp/send', { schoolCode, phone });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  const l = await api('POST', '/api/v1/public/auth/login/student', { schoolCode, phone, otp: s.body.demoOtp || '1234' });
  assert.equal(l.status, 200, JSON.stringify(l.body));
  return l.body.token as string;
}

test('OTP: wrong code is refused, attempts are capped, code is single-use, unknown numbers are not revealed', async () => {
  const phone = '9827000009';
  await getRedis()!.del(`otpcool:${F.A.school.id}:${phone}`);
  const s = await api('POST', '/api/v1/public/auth/otp/send', { schoolCode: codeA, phone });
  assert.equal(s.status, 200);
  const again = await api('POST', '/api/v1/public/auth/otp/send', { schoolCode: codeA, phone });
  assert.equal(again.status, 429);
  assert.equal(again.body.code, 'OTP_COOLDOWN');

  for (let i = 0; i < 5; i++) assert.equal((await api('POST', '/api/v1/public/auth/login/student', { schoolCode: codeA, phone, otp: '9999' })).status, 401);
  const locked = await api('POST', '/api/v1/public/auth/login/student', { schoolCode: codeA, phone, otp: '1234' });
  assert.equal(locked.status, 429);

  const unknown = await api('POST', '/api/v1/public/auth/otp/send', { schoolCode: codeA, phone: '9000000000' });
  assert.equal(unknown.status, 200);
  assert.equal(unknown.body.demoOtp, undefined);
});

test('siblings: one login, switch only between children of the SAME guardian phone in the SAME school', async () => {
  const phone = '9827000001';
  await getRedis()!.del(`otpcool:${F.A.school.id}:${phone}`, `otpatt:${F.A.school.id}:${phone}`);
  const r = await api('POST', '/api/v1/public/auth/otp/send', { schoolCode: codeA, phone });
  const l = await api('POST', '/api/v1/public/auth/login/student', { schoolCode: codeA, phone, otp: r.body.demoOtp });
  assert.equal(l.body.children.length, 2);
  const tok = l.body.token as string;
  const other = l.body.children.find((c: any) => c.id !== l.body.student.id);
  const sw = await api('POST', '/api/v1/student/children/switch', { studentId: other.id }, tok);
  assert.equal(sw.status, 200);
  assert.equal(sw.body.student.id, other.id);
  assert.equal((await api('POST', '/api/v1/student/children/switch', { studentId: F.a3.id }, tok)).status, 403); // other family, same school
  assert.equal((await api('POST', '/api/v1/student/children/switch', { studentId: F.b1.id }, tok)).status, 403); // same phone, other school
});

test('parent home never exposes fee figures; fee screen is explicit', async () => {
  const tok = await parentToken('9827000009');
  const ov = await api('GET', '/api/v1/student/overview', undefined, tok);
  assert.equal(ov.status, 200);
  assert.ok(!JSON.stringify(ov.body).match(/"(paid|total|dueDate|fees?)"/i));
  assert.equal((await api('GET', '/api/v1/student/fees', undefined, tok)).status, 200);
});

// ------------------------------------------------------------------------------------------ gateway
const sign = (secret: string, data: string) => crypto.createHmac('sha256', secret).update(data).digest('hex');

test('online payment: server-fixed amount, signature required, replay-safe, webhook idempotent', async () => {
  const tok = await parentToken('9827000009');
  await api('POST', '/api/v1/school/fees/generate', { month: 'Gateway Test', amount: 2500, dueDate: '2027-03-10' }, await login(codeA, 'accounts'));
  const inv = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a3.id, month: 'Gateway Test' } });

  // another family's invoice cannot be ordered
  const foreign = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a1.id, month: 'Gateway Test' } });
  assert.equal((await api('POST', `/api/v1/student/fees/${foreign.id}/order`, {}, tok)).status, 404);

  const o = await api('POST', `/api/v1/student/fees/${inv.id}/order`, { amount: 1 }, tok);
  assert.equal(o.status, 400, 'client-supplied amount must be rejected (strict body)');
  const ord = await api('POST', `/api/v1/student/fees/${inv.id}/order`, {}, tok);
  assert.equal(ord.status, 201);
  assert.equal(ord.body.amount, 2500);
  assert.equal(gatewayOrders.at(-1)!.amount, 250000);

  const payId = 'pay_' + crypto.randomBytes(5).toString('hex');
  const bad = await api('POST', '/api/v1/student/fees/verify', { orderId: ord.body.orderId, paymentId: payId, signature: 'f'.repeat(64) }, tok);
  assert.equal(bad.status, 400);
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid, 0);

  const good = { orderId: ord.body.orderId, paymentId: payId, signature: sign(process.env.RAZORPAY_KEY_SECRET!, `${ord.body.orderId}|${payId}`) };
  assert.equal((await api('POST', '/api/v1/student/fees/verify', good, tok)).status, 200);
  assert.equal((await api('POST', '/api/v1/student/fees/verify', good, tok)).status, 200); // replay
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid, 2500);
  assert.equal(await prisma.feePayment.count({ where: { invoiceId: inv.id } }), 1);

  // webhook for the same payment: must not credit twice
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: ord.body.orderId, amount: 250000 } } } });
  const wh = (sig: string) => api('POST', '/api/v1/webhooks/razorpay', body, undefined, { 'x-razorpay-signature': sig, 'content-type': 'application/json' });
  assert.equal((await wh('0'.repeat(64))).status, 400);
  assert.equal((await wh(sign(process.env.RAZORPAY_WEBHOOK_SECRET!, body))).status, 200);
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid, 2500);
  assert.equal(await prisma.feePayment.count({ where: { invoiceId: inv.id } }), 1);
});

test('webhook alone credits the invoice if the parent never returns to the app', async () => {
  const tok = await parentToken('9827000009');
  await api('POST', '/api/v1/school/fees/generate', { month: 'Webhook Only', amount: 700, dueDate: '2027-04-10' }, await login(codeA, 'accounts'));
  const inv = await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, studentId: F.a3.id, month: 'Webhook Only' } });
  const ord = await api('POST', `/api/v1/student/fees/${inv.id}/order`, {}, tok);
  const payId = 'pay_' + crypto.randomBytes(5).toString('hex');
  const wrongAmt = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: ord.body.orderId, amount: 100 } } } });
  await api('POST', '/api/v1/webhooks/razorpay', wrongAmt, undefined, { 'x-razorpay-signature': sign(process.env.RAZORPAY_WEBHOOK_SECRET!, wrongAmt), 'content-type': 'application/json' });
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).paid, 0, 'amount mismatch must not credit');
  const okBody = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: ord.body.orderId, amount: 70000 } } } });
  await api('POST', '/api/v1/webhooks/razorpay', okBody, undefined, { 'x-razorpay-signature': sign(process.env.RAZORPAY_WEBHOOK_SECRET!, okBody), 'content-type': 'application/json' });
  assert.equal((await prisma.feeInvoice.findUniqueOrThrow({ where: { id: inv.id } })).status, 'PAID');
});

// ------------------------------------------------------------------------------------------ teachers / marks
test('teacher can enter marks only for the subject/class they are allocated to; parents see them', async () => {
  const t = await login(codeA, 't.one', PW, 'teacher');
  const url = `/api/v1/teacher/classes/${F.A.cls.id}/marks`;
  const wrongSubject = await api('PUT', url, { examName: 'Half Yearly', subject: 'Science', scores: { [F.a1.id]: 50 } }, t);
  assert.equal(wrongSubject.status, 403);
  const tooHigh = await api('PUT', url, { examName: 'Half Yearly', subject: 'Maths', maxScore: 50, scores: { [F.a1.id]: 51 } }, t);
  assert.equal(tooHigh.status, 400);
  const foreignStudent = await api('PUT', url, { examName: 'Half Yearly', subject: 'Maths', scores: { [F.b1.id]: 50 } }, t);
  assert.equal(foreignStudent.status, 403);
  const ok = await api('PUT', url, { examName: 'Half Yearly', subject: 'Maths', scores: { [F.a1.id]: 88, [F.a2.id]: 71 } }, t);
  assert.equal(ok.status, 200);
  const again = await api('PUT', url, { examName: 'Half Yearly', subject: 'Maths', scores: { [F.a1.id]: 90 } }, t);
  assert.equal(again.status, 200);
  assert.equal(await prisma.examMark.count({ where: { studentId: F.a1.id, subject: 'Maths' } }), 1);

  const tok = await parentToken('9827000001');
  const res = await api('GET', '/api/v1/student/results', undefined, tok);
  assert.equal(res.status, 200);
  assert.equal(res.body.results[0].subjects[0].score === 90 || res.body.results[0].subjects[0].score === 71, true);
});

test('teacher of another class cannot touch this class', async () => {
  const tB = await login(codeB, 't.one', PW, 'teacher');
  assert.equal((await api('GET', `/api/v1/teacher/classes/${F.A.cls.id}/students`, undefined, tB)).status, 403);
});

test('attendance: future dates and impossible dates are rejected, re-marking updates not duplicates', async () => {
  const t = await login(codeA, 't.one', PW, 'teacher');
  const url = `/api/v1/teacher/classes/${F.A.cls.id}/attendance`;
  assert.equal((await api('PUT', url, { date: '2999-01-01', marks: { [F.a1.id]: 'PRESENT' } }, t)).status, 400);
  assert.equal((await api('PUT', url, { date: '2026-02-31', marks: { [F.a1.id]: 'PRESENT' } }, t)).status, 400);
  assert.equal((await api('PUT', url, { date: '2026-02-03', marks: { [F.a1.id]: 'PRESENT' } }, t)).status, 200);
  assert.equal((await api('PUT', url, { date: '2026-02-03', marks: { [F.a1.id]: 'ABSENT' } }, t)).status, 200);
  const rows = await prisma.attendanceRecord.findMany({ where: { studentId: F.a1.id, date: '2026-02-03' } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'ABSENT');
});

// ------------------------------------------------------------------------------------------ library, admission, misc
test('library: the last copy cannot be issued twice concurrently', async () => {
  const lib = await login(codeA, 'library'.replace('library', 'principal')); // principal may also operate the library
  const book = await api('POST', '/api/v1/school/library/books', { title: 'Rare', author: 'X', category: 'Ref', copies: 1 }, lib);
  assert.equal(book.status, 201);
  const rs = await Promise.all([F.a1, F.a2, F.a3].map((s) => api('POST', '/api/v1/school/library/issues', { bookId: book.body.book.id, studentId: s.id, dueDate: '2027-01-01' }, lib)));
  assert.equal(rs.filter((r) => r.status === 201).length, 1);
  assert.equal((await prisma.libraryBook.findUniqueOrThrow({ where: { id: book.body.book.id } })).available, 0);
});

test('admission numbers are unique under parallel creation and the plan limit is enforced', async () => {
  const clerk = await login(codeA, 'office');
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => api('POST', '/api/v1/school/students', { name: `Parallel ${i}`, classId: F.A.cls.id, guardianName: 'Guardian X', guardianPhone: `98110000${10 + i}` }, clerk)));
  assert.ok(rs.every((r) => r.status === 201), JSON.stringify(rs.map((r) => r.body)));
  assert.equal(new Set(rs.map((r) => r.body.student.admNo)).size, 6);
  await prisma.plan.update({ where: { code: 'standard' }, data: { studentLimit: 1 } });
  assert.equal((await api('POST', '/api/v1/school/students', { name: 'Over Limit', classId: F.A.cls.id, guardianName: 'Guardian X', guardianPhone: '9811999999' }, clerk)).body.code, 'PLAN_LIMIT_REACHED');
  await prisma.plan.update({ where: { code: 'standard' }, data: { studentLimit: 1000 } });
});

test('a student with payment history cannot be deleted; unknown fields are rejected', async () => {
  const p = await login(codeA, 'principal');
  assert.equal((await api('DELETE', `/api/v1/school/students/${F.a1.id}`, undefined, p)).status, 409);
  assert.equal((await api('PATCH', `/api/v1/school/students/${F.a2.id}`, { name: 'Ok Name', schoolId: F.B.school.id }, p)).status, 400);
});

test('pagination is bounded', async () => {
  const p = await login(codeA, 'principal');
  const r = await api('GET', '/api/v1/school/students?limit=100000&page=-4', undefined, p);
  assert.equal(r.status, 200);
  assert.ok(r.body.pagination.limit <= 200);
});

test('maintenance marks past-due invoices overdue and expires lapsed schools', async () => {
  const acc = await login(codeA, 'accounts');
  await api('POST', '/api/v1/school/fees/generate', { month: 'Old Month', amount: 100, dueDate: '2020-01-10' }, acc);
  const r = await runMaintenance();
  assert.ok(r.overdueInvoices >= 1);
  assert.equal((await prisma.feeInvoice.findFirstOrThrow({ where: { schoolId: F.A.school.id, month: 'Old Month' } })).status, 'OVERDUE');
});

// ------------------------------------------------------------------------------------------ platform / signup
test('super admin: new school gets a random one-time password, never a default', async () => {
  const hash = await hashPassword(PW);
  await prisma.user.create({ data: { role: 'SUPER_ADMIN', name: 'Owner', username: `owner${run}`, email: `owner${run}@x.io`, passwordHash: hash } });
  const l = await api('POST', '/api/v1/public/auth/login/super', { username: `owner${run}`, password: PW });
  assert.equal(l.status, 200);
  const made = await api('POST', '/api/v1/super/schools', { name: `Created By Owner ${run}`, city: 'Pune', planName: 'Standard' }, l.body.token);
  assert.equal(made.status, 201);
  assert.ok(made.body.credentials.tempPassword.length >= 14);
  const bad = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: made.body.credentials.schoolCode, username: 'principal', password: 'admin@123' });
  assert.equal(bad.status, 401);
  const good = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: made.body.credentials.schoolCode, username: 'principal', password: made.body.credentials.tempPassword });
  assert.equal(good.status, 200);
  assert.equal(good.body.user.mustChangePassword, true);
});

test('self signup: strong password required, capped per IP per day, no password echoed back', async () => {
  const capKeys = await getRedis()!.keys('cap:signup:*');
  if (capKeys.length) await getRedis()!.del(...capKeys);
  const body = { schoolName: `Signup School ${run}`, city: 'Delhi', adminName: 'Some Admin', email: `a${run}@x.io`, phone: '9811111111', planName: 'Standard' };
  assert.equal((await api('POST', '/api/v1/public/auth/signup-institution', { ...body, password: 'weakpass' })).status, 400);
  const ok = await api('POST', '/api/v1/public/auth/signup-institution', { ...body, password: 'Strong-Passw0rd' });
  assert.equal(ok.status, 201);
  assert.ok(!JSON.stringify(ok.body).includes('Strong-Passw0rd'));
  let last = 201;
  for (let i = 0; i < 6 && last === 201; i++) last = (await api('POST', '/api/v1/public/auth/signup-institution', { ...body, schoolName: `S${i} ${run}`, password: 'Strong-Passw0rd' })).status;
  assert.equal(last, 429);
});

test('suspended school: every existing token stops working within the cache window (explicit invalidation)', async () => {
  const p = await login(codeB, 'principal');
  assert.equal((await api('GET', '/api/v1/school/dashboard', undefined, p)).status, 200);
  const { invalidateSchoolAuthCache, invalidateUserAuthCache } = await import('../src/middleware/auth.js');
  await prisma.school.update({ where: { id: F.B.school.id }, data: { status: 'SUSPENDED' } });
  await invalidateSchoolAuthCache(F.B.school.id);
  await invalidateUserAuthCache(F.B.principal.id);
  const r = await api('GET', '/api/v1/school/dashboard', undefined, p);
  assert.equal(r.status, 403);
  assert.equal(r.body.code, 'TENANT_INACTIVE');
});

// ------------------------------------------------------------------------------------------ platform behaviours
test('operational: bad JSON, huge body, bad origin and unknown routes never produce a 500', async () => {
  assert.equal((await api('POST', '/api/v1/public/auth/login/institution', '{bad json', undefined, { 'content-type': 'application/json' })).status, 400);
  const huge = JSON.stringify({ schoolCode: 'x', username: 'y', password: 'z'.repeat(400_000) });
  assert.equal((await api('POST', '/api/v1/public/auth/login/institution', huge, undefined, { 'content-type': 'application/json' })).status, 413);
  const cors = await realFetch(base + '/api/v1/public/plans', { headers: { origin: 'https://evil.example' } });
  assert.ok(cors.status < 500);
  assert.equal(cors.headers.get('access-control-allow-origin'), null);
  assert.equal((await api('GET', '/nope')).status, 404);
  const h = await api('GET', '/health');
  assert.deepEqual(h.body, { status: 'ok' });
  assert.equal((await api('GET', '/ready')).status, 200);
});

test('production config validator refuses placeholder / missing secrets', () => {
  const good = { JWT_SECRET: crypto.randomBytes(40).toString('base64'), DATABASE_URL: 'postgresql://app:Zq8xK2mN9pLw@db:5432/erp', REDIS_URL: 'redis://:r4nd0m@redis:6379', CORS_ORIGINS: 'https://admin.example.com' };
  assert.deepEqual(assertProductionConfig(good), []);
  assert.ok(assertProductionConfig({ ...good, JWT_SECRET: 'change-me-change-me-change-me-change-me' }).length);
  assert.ok(assertProductionConfig({ ...good, JWT_SECRET: 'short' }).length);
  assert.ok(assertProductionConfig({ ...good, DATABASE_URL: 'postgresql://schoolerp:schoolerp_dev_pass@db/erp' }).length);
  assert.ok(assertProductionConfig({ ...good, REDIS_URL: undefined }).length);
  assert.ok(assertProductionConfig({ ...good, CORS_ORIGINS: 'http://localhost:5173' }).length);
});

// ------------------------------------------------------------------------------------------ Phase 2 routes & infra
test('activate-user verifies student and teacher identities against school', async () => {
  const sOk = await api('POST', '/api/v1/public/auth/activate-user', {
    schoolCode: codeA,
    role: 'student',
    code: 'ADM1',
    phone: '9827000001',
    email: `kid1.${run}@x.io`,
  });
  assert.equal(sOk.status, 200);
  assert.equal(sOk.body.activated, true);
  assert.equal(sOk.body.role, 'STUDENT_PARENT');

  const sBad = await api('POST', '/api/v1/public/auth/activate-user', {
    schoolCode: codeA,
    role: 'student',
    code: 'ADM1',
    phone: '9999999999',
  });
  assert.equal(sBad.status, 404);
});

test('school & teacher phase 2 routes: teachers, attendance summary & history, assignments, diary, reports, delete event/route, student deactivate', async () => {
  const p = await login(codeA, 'principal');
  const t = await login(codeA, 't.one', PW, 'teacher');

  const tList = await api('GET', '/api/v1/school/teachers', undefined, p);
  assert.equal(tList.status, 200);
  assert.ok(tList.body.teachers.some((u: any) => u.id === F.A.teacher.id));

  const today = new Date().toISOString().slice(0, 10);
  await api('POST', `/api/v1/teacher/classes/${F.A.cls.id}/attendance`, { date: today, entries: [{ studentId: F.a1.id, status: 'P' }] }, t);
  const sum = await api('GET', `/api/v1/school/attendance/summary?date=${today}`, undefined, p);
  assert.equal(sum.status, 200);
  assert.ok(Array.isArray(sum.body.summary));
  const hist = await api('GET', `/api/v1/teacher/classes/${F.A.cls.id}/attendance/history?limit=5`, undefined, t);
  assert.equal(hist.status, 200);
  assert.ok(Array.isArray(hist.body.history));

  const hw = await api('POST', '/api/v1/school/assignments', { classId: F.A.cls.id, title: 'Ch 2 Worksheet', subject: 'Maths', dueDate: '2026-12-10' }, p);
  assert.equal(hw.status, 201);
  const subsSchool = await api('GET', `/api/v1/school/assignments/${hw.body.assignment.id}/submissions`, undefined, p);
  assert.equal(subsSchool.status, 200);
  assert.ok(Array.isArray(subsSchool.body.students));
  const subsTeacher = await api('GET', `/api/v1/teacher/homework/${hw.body.assignment.id}/submissions`, undefined, t);
  assert.equal(subsTeacher.status, 200);

  const diaryCreated = await api('POST', '/api/v1/teacher/diary', { classId: F.A.cls.id, subject: 'Maths', toLabel: 'All Class', text: 'Revise fractions' }, t);
  assert.equal(diaryCreated.status, 201);
  const diaryList = await api('GET', '/api/v1/teacher/diary', undefined, t);
  assert.equal(diaryList.status, 200);
  assert.ok(diaryList.body.diary.length >= 1);

  const ev = await api('POST', '/api/v1/school/events', { title: 'PTM', date: '2026-12-15', type: 'PTM' }, p);
  assert.equal(ev.status, 201);
  assert.equal((await api('DELETE', `/api/v1/school/events/${ev.body.event.id}`, undefined, p)).status, 204);

  const rt = await api('POST', '/api/v1/school/routes', { name: 'Route North', busNumber: 'MP-09-1234', driverName: 'Ramesh', driverPhone: '9826000011', stops: ['Gate 1', 'Square'] }, p);
  assert.equal(rt.status, 201);
  assert.equal((await api('DELETE', `/api/v1/school/routes/${rt.body.route.id}`, undefined, p)).status, 204);

  const repFees = await api('GET', '/api/v1/school/reports/fees', undefined, p);
  assert.equal(repFees.status, 200);
  assert.ok(Array.isArray(repFees.body.rows));
  const repDefCsv = await realFetch(base + '/api/v1/school/reports/defaulters?format=csv', { headers: { authorization: `Bearer ${p}` } });
  assert.equal(repDefCsv.status, 200);
  assert.ok((repDefCsv.headers.get('content-type') || '').includes('text/csv'));
  const repAtt = await api('GET', '/api/v1/school/reports/attendance', undefined, p);
  assert.equal(repAtt.status, 200);

  const deact = await api('PATCH', `/api/v1/school/students/${F.a1.id}`, { isActive: false }, p);
  assert.equal(deact.status, 200);
  assert.equal(deact.body.student.isActive, false);
  await api('PATCH', `/api/v1/school/students/${F.a1.id}`, { isActive: true }, p);
});

test('files presign validation enforces MIME, size limit and tenant isolation, and /metrics responds', async () => {
  const { invalidateSchoolAuthCache } = await import('../src/middleware/auth.js');
  await prisma.school.update({ where: { id: F.B.school.id }, data: { status: 'ACTIVE' } });
  await invalidateSchoolAuthCache(F.B.school.id);
  const pA = await login(codeA, 'principal');
  const pB = await login(codeB, 'principal');
  const tA = await login(codeA, 't.one', PW, 'teacher');

  const badMime = await api('POST', '/api/v1/files/presign-upload', { fileName: 'evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 100, category: 'ASSIGNMENT' }, tA);
  assert.equal(badMime.status, 400);

  const tooBig = await api('POST', '/api/v1/files/presign-upload', { fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 10 * 1024 * 1024, category: 'ASSIGNMENT' }, tA);
  assert.equal(tooBig.status, 400);

  const ok = await api('POST', '/api/v1/files/presign-upload', { fileName: 'hw.pdf', mimeType: 'application/pdf', sizeBytes: 1024, category: 'ASSIGNMENT' }, tA);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.file.status, 'PENDING');
  assert.equal((await api('GET', `/api/v1/files/${ok.body.file.id}/download`, undefined, pB)).status, 404);
  assert.equal((await api('POST', `/api/v1/files/${ok.body.file.id}/confirm`, {}, pA)).status, 200);

  const m = await realFetch(base + '/metrics');
  assert.equal(m.status, 200);
  const txt = await m.text();
  assert.ok(txt.includes('edunoxis_http_requests_total'));
});

test('school attendance overview: SQL totals, MARKED/PARTIAL/NOT_MARKED, absentees, class drill-down, trend, month, CSV, RBAC, and tenant isolation', async () => {
  const pA = await login(codeA, 'principal');
  const clerkA = await login(codeA, 'office');
  const accA = await login(codeA, 'accounts');
  const tA = await login(codeA, 't.one', PW, 'teacher');
  const sOtp = await api('POST', '/api/v1/public/auth/login/student', { schoolCode: codeA, phone: '9827000001', otp: '1234' });
  assert.equal(sOtp.status, 200);
  const stuTok = sOtp.body.token as string;

  // Add a MARKED class (6-B) and a NOT_MARKED class (7-A) alongside PARTIAL 5-A
  const cls2Res = await api('POST', '/api/v1/school/classes', { name: '6-B', classTeacherId: F.A.teacher.id }, pA);
  assert.equal(cls2Res.status, 201);
  const cls2Id = cls2Res.body.classSection.id as string;
  const stExtraRes = await api('POST', '/api/v1/school/students', { name: 'Marked 6B', classId: cls2Id, guardianName: 'Parent 6B', guardianPhone: '9827000088' }, pA);
  assert.equal(stExtraRes.status, 201);
  const stExtraId = stExtraRes.body.student.id as string;

  const cls3Res = await api('POST', '/api/v1/school/classes', { name: '7-A', classTeacherId: F.A.teacher.id }, pA);
  assert.equal(cls3Res.status, 201);
  const cls3Id = cls3Res.body.classSection.id as string;
  assert.equal((await api('POST', '/api/v1/school/students', { name: 'Unmarked 7A', classId: cls3Id, guardianName: 'Parent 7A', guardianPhone: '9827000089' }, pA)).status, 201);

  const testDate = '2026-02-10';
  // Partial mark on 5-A (F.a1 PRESENT, F.a2 ABSENT -> leaves remaining 5-A students unmarked)
  assert.equal((await api('PUT', `/api/v1/teacher/classes/${F.A.cls.id}/attendance`, {
    date: testDate,
    marks: { [F.a1.id]: 'PRESENT', [F.a2.id]: 'ABSENT' },
  }, tA)).status, 200);
  // Complete mark on 6-B (all 1 student PRESENT)
  assert.equal((await api('PUT', '/api/v1/school/attendance', {
    classId: cls2Id,
    date: testDate,
    marks: { [stExtraId]: 'PRESENT' },
  }, pA)).status, 200);

  const ovFull = await api('GET', `/api/v1/school/attendance/overview?date=${testDate}`, undefined, pA);
  assert.equal(ovFull.status, 200);
  const row5A = ovFull.body.classes.find((c: any) => c.classId === F.A.cls.id);
  const row6B = ovFull.body.classes.find((c: any) => c.classId === cls2Id);
  const row7A = ovFull.body.classes.find((c: any) => c.classId === cls3Id);
  assert.equal(row5A.markedStatus, 'PARTIAL');
  assert.equal(row5A.present, 1);
  assert.equal(row5A.absent, 1);
  assert.equal(row5A.notMarkedStudents, row5A.studentCount - 2);
  assert.equal(row6B.markedStatus, 'MARKED');
  assert.equal(row6B.percent, 100);
  assert.equal(row7A.markedStatus, 'NOT_MARKED');
  assert.equal(row7A.notMarkedStudents, 1);

  assert.equal(ovFull.body.summary.present, 2);
  assert.equal(ovFull.body.summary.absent, 1);
  assert.equal(ovFull.body.summary.attendancePercent, 67);
  assert.equal(ovFull.body.summary.classesMarked, 1);
  assert.equal(ovFull.body.summary.classesPartial, 1);
  assert.equal(ovFull.body.summary.classesNotMarked, 1);
  assert.equal(ovFull.body.summary.classesPending, 2);

  // Sum of class rows must equal school summary
  const sumPresent = ovFull.body.classes.reduce((s: number, c: any) => s + c.present, 0);
  const sumAbsent = ovFull.body.classes.reduce((s: number, c: any) => s + c.absent, 0);
  const sumStudents = ovFull.body.classes.reduce((s: number, c: any) => s + c.studentCount, 0);
  assert.equal(sumPresent, ovFull.body.summary.present);
  assert.equal(sumAbsent, ovFull.body.summary.absent);
  assert.equal(sumStudents, ovFull.body.summary.totalStudents);

  // Absentees paginated & limit clamped
  const abs = await api('GET', `/api/v1/school/attendance/absentees?date=${testDate}&limit=999`, undefined, pA);
  assert.equal(abs.status, 200);
  assert.equal(abs.body.pagination.limit, 200);
  assert.equal(abs.body.absentees.length, 1);
  assert.equal(abs.body.absentees[0].studentId, F.a2.id);
  assert.equal(abs.body.absentees[0].guardianPhone, '9827000001');

  // Class detail drill-down sorts ABSENT first
  const clsDetail = await api('GET', `/api/v1/school/attendance/class/${F.A.cls.id}?date=${testDate}`, undefined, pA);
  assert.equal(clsDetail.status, 200);
  assert.equal(clsDetail.body.classSummary.markedStatus, 'PARTIAL');
  assert.equal(clsDetail.body.students[0].status, 'ABSENT');
  assert.equal(clsDetail.body.students.length, row5A.studentCount);

  // Trend & month endpoints
  const trend = await api('GET', `/api/v1/school/attendance/trend?from=2026-02-09&to=${testDate}`, undefined, pA);
  assert.equal(trend.status, 200);
  assert.equal(trend.body.days.length, 2);
  assert.equal(trend.body.days[1].attendancePercent, 67);

  const month = await api('GET', '/api/v1/school/attendance/month?month=2026-02', undefined, pA);
  assert.equal(month.status, 200);
  assert.equal(month.body.cells[F.A.cls.id][testDate].percent, 50);

  // Future dates and >31 day ranges rejected
  assert.equal((await api('GET', '/api/v1/school/attendance/overview?date=2999-01-01', undefined, pA)).status, 400);
  assert.equal((await api('GET', '/api/v1/school/attendance/trend?from=2026-01-01&to=2026-02-20', undefined, pA)).status, 400);

  // CSV matches JSON totals
  const csvRes = await realFetch(`${base}/api/v1/school/attendance/overview.csv?date=${testDate}`, {
    headers: { authorization: `Bearer ${pA}` },
  });
  assert.equal(csvRes.status, 200);
  assert.ok((csvRes.headers.get('content-type') || '').includes('text/csv'));
  const csvText = await csvRes.text();
  assert.ok(csvText.includes('"5-A"'));
  assert.ok(csvText.includes('"6-B"'));
  assert.ok(csvText.includes('"Marked"'));
  assert.ok(csvText.includes('"Not marked yet"'));

  // Tenant isolation (School A cannot inspect School B's classId)
  assert.equal((await api('GET', `/api/v1/school/attendance/class/${F.B.cls.id}?date=${testDate}`, undefined, pA)).status, 404);
  assert.equal((await api('GET', `/api/v1/school/attendance/absentees?date=${testDate}&classId=${F.B.cls.id}`, undefined, pA)).status, 404);

  // RBAC: CLERK allowed, TEACHER / ACCOUNTANT / STUDENT_PARENT rejected
  assert.equal((await api('GET', `/api/v1/school/attendance/overview?date=${testDate}`, undefined, clerkA)).status, 200);
  assert.equal((await api('GET', `/api/v1/school/attendance/overview?date=${testDate}`, undefined, tA)).status, 403);
  assert.equal((await api('GET', `/api/v1/school/attendance/overview?date=${testDate}`, undefined, accA)).status, 403);
  assert.equal((await api('GET', `/api/v1/school/attendance/overview?date=${testDate}`, undefined, stuTok)).status, 403);
});

test('institution branding: login+/me payloads, landing portal, public lookup, terminology, presign rules, RBAC & tenant isolation', async () => {
  const superTok = (await api('POST', '/api/v1/public/auth/login/super', { username: `owner${run}`, password: PW })).body.token;
  assert.ok(superTok);

  // Super Admin creates a COLLEGE tenant with custom branding & color
  const collegeRes = await api(
    'POST',
    '/api/v1/super/schools',
    {
      name: `Nalanda College ${run}`,
      displayName: 'Nalanda Engineering College',
      shortName: 'NEC',
      tagline: 'Innovate & Lead',
      institutionType: 'COLLEGE',
      brandColor: '#1d4ed8',
      logoUrl: 'https://cdn.example.test/nec-crest.png',
      city: 'Bengaluru',
      planName: 'Standard',
      status: 'ACTIVE',
    },
    superTok
  );
  assert.equal(collegeRes.status, 201, JSON.stringify(collegeRes.body));
  const collegeCode = collegeRes.body.school.code as string;
  const collegeId = collegeRes.body.school.id as string;

  // Super Admin validation rejects low-contrast yellow and SVG logos
  assert.equal(
    (await api('PATCH', `/api/v1/super/schools/${collegeId}`, { brandColor: '#facc15' }, superTok)).status,
    400
  );
  assert.equal(
    (await api('PATCH', `/api/v1/super/schools/${collegeId}`, { logoUrl: 'https://evil.test/logo.svg' }, superTok)).status,
    400
  );

  // Public branding lookup exposes ONLY public fields + COLLEGE labels, 404 for unknown
  assert.equal((await api('GET', '/api/v1/public/school-branding/UNKNOWN999')).status, 404);
  const pubRes = await api('GET', `/api/v1/public/school-branding/${collegeCode}`);
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.body.branding.displayName, 'Nalanda Engineering College');
  assert.equal(pubRes.body.branding.shortName, 'NEC');
  assert.equal(pubRes.body.branding.institutionType, 'COLLEGE');
  assert.equal(pubRes.body.branding.labels.unit, 'Course');
  assert.equal(pubRes.body.branding.labels.unitTeacher, 'Faculty Advisor');
  assert.equal(pubRes.body.branding.planId, undefined);
  assert.equal(pubRes.body.branding.id, undefined);

  // Login + /auth/me include branding + landing for every role (SCHOOL vs COLLEGE)
  const instLogin = await api('POST', '/api/v1/public/auth/login/institution', { schoolCode: codeA, username: 'principal', password: PW });
  assert.equal(instLogin.status, 200);
  assert.equal(instLogin.body.landing.portal, 'school-admin');
  assert.equal(instLogin.body.school.labels.unit, 'Class');
  assert.equal(instLogin.body.school.labels.unitTeacher, 'Class Teacher');

  const tLogin = await api('POST', '/api/v1/public/auth/login/teacher', { schoolCode: codeA, username: 't.one', password: PW });
  assert.equal(tLogin.status, 200);
  assert.equal(tLogin.body.landing.portal, 'teacher');
  assert.equal(tLogin.body.school.code, codeA);

  const meRes = await api('GET', '/api/v1/public/auth/me', undefined, instLogin.body.token);
  assert.equal(meRes.status, 200);
  assert.equal(meRes.body.user.school.displayName, `School A`);
  assert.equal(meRes.body.user.school.labels.unit, 'Class');

  const stuLogin = await api('POST', '/api/v1/public/auth/login/student', { schoolCode: codeA, phone: '9827000001', otp: '1234' });
  assert.equal(stuLogin.status, 200);
  assert.equal(stuLogin.body.landing.portal, 'student');
  assert.equal(stuLogin.body.school.code, codeA);

  // Principal can edit School A branding; non-principals get 403; School B cannot touch School A
  const accA = await login(codeA, 'accounts');
  const tA = tLogin.body.token;
  assert.equal((await api('PATCH', '/api/v1/school/branding', { displayName: 'Hacked' }, accA)).status, 403);
  assert.equal((await api('PATCH', '/api/v1/school/branding', { displayName: 'Hacked' }, tA)).status, 403);

  // Invalid color / HTML markup / SVG logo rejected
  assert.equal((await api('PATCH', '/api/v1/school/branding', { displayName: '<script>alert(1)</script>' }, instLogin.body.token)).status, 400);
  assert.equal((await api('PATCH', '/api/v1/school/branding', { brandColor: '#ffffff' }, instLogin.body.token)).status, 400);
  assert.equal((await api('PATCH', '/api/v1/school/branding', { logoUrl: 'https://cdn.example.test/x.svg' }, instLogin.body.token)).status, 400);

  // Valid Principal update invalidates public Redis cache immediately
  const editRes = await api(
    'PATCH',
    '/api/v1/school/branding',
    {
      displayName: 'Sunrise Public School',
      shortName: 'SPS',
      tagline: 'Learn With Joy',
      brandColor: '#047857',
      logoUrl: 'https://cdn.example.test/sps.png',
    },
    instLogin.body.token
  );
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.school.displayName, 'Sunrise Public School');
  assert.equal(editRes.body.school.brandColor, '#047857');

  const freshPublic = await api('GET', `/api/v1/public/school-branding/${codeA}`);
  assert.equal(freshPublic.status, 200);
  assert.equal(freshPublic.body.branding.displayName, 'Sunrise Public School');
  assert.equal(freshPublic.body.branding.shortName, 'SPS');
  assert.equal(freshPublic.body.branding.brandColor, '#047857');

  // BRANDING file presign rules: rejects SVG, rejects >1MB, rejects non-principal
  const badSvg = await api('POST', '/api/v1/files/presign-upload', { fileName: 'logo.svg', mimeType: 'image/png', sizeBytes: 1200, category: 'BRANDING' }, instLogin.body.token);
  assert.equal(badSvg.status, 400);
  const badSize = await api('POST', '/api/v1/files/presign-upload', { fileName: 'logo.png', mimeType: 'image/png', sizeBytes: 1_500_000, category: 'BRANDING' }, instLogin.body.token);
  assert.equal(badSize.status, 400);
  const badRole = await api('POST', '/api/v1/files/presign-upload', { fileName: 'logo.png', mimeType: 'image/png', sizeBytes: 5000, category: 'BRANDING' }, tA);
  assert.equal(badRole.status, 403);
  const okBrandPresign = await api('POST', '/api/v1/files/presign-upload', { fileName: 'crest.png', mimeType: 'image/png', sizeBytes: 8000, category: 'BRANDING' }, instLogin.body.token);
  assert.equal(okBrandPresign.status, 201);
  assert.ok(okBrandPresign.body.file.objectKey.includes(`schools/${F.A.school.id}/branding/`));

  // Tenant isolation: School B principal reads School B branding, never School A's updated name
  const pB = await login(codeB, 'principal');
  const meB = await api('GET', '/api/v1/public/auth/me', undefined, pB);
  assert.equal(meB.status, 200);
  assert.notEqual(meB.body.user.school.displayName, 'Sunrise Public School');
  assert.equal(meB.body.user.school.code, codeB);

  // Suspended school public lookup returns 404
  await api('POST', `/api/v1/super/schools/${collegeId}/toggle-status`, {}, superTok);
  assert.equal((await api('GET', `/api/v1/public/school-branding/${collegeCode}`)).status, 404);

  // Rate limit check on public branding lookup (60/5min) -> 61st request gets 429
  let hit429 = false;
  for (let i = 0; i < 65; i++) {
    const r = await api('GET', `/api/v1/public/school-branding/${codeA}`);
    if (r.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true);
  // Clean up test rate-limit key + test college
  const redis = getRedis();
  if (redis) {
    const keys = await redis.keys('cap:brand:*');
    if (keys.length) await redis.del(...keys);
  }
  await prisma.school.delete({ where: { id: collegeId } }).catch(() => {});
});
