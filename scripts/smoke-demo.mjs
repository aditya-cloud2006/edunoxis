/**
 * End-to-end demo API smoke verification script.
 * Usage:
 *   API_URL="https://edunoxis-demo-api.onrender.com" SUPER_USER="superadmin" SUPER_PASSWORD="..." DEMO_PASSWORD="..." node scripts/smoke-demo.mjs
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const API_URL = (process.env.API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const SUPER_USER = process.env.SUPER_USER || 'superadmin';
const SUPER_PASSWORD = process.env.SUPER_PASSWORD || '';
const DEMO_ORIGIN = process.env.DEMO_ORIGIN || '';

if (!SUPER_PASSWORD) {
  console.error('Set SUPER_PASSWORD (and API_URL) before running smoke-demo.mjs');
  process.exit(1);
}

async function req(method, path, { body, token, origin } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  if (origin) headers.origin = origin;
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, body: json };
}

async function main() {
  console.log(`Running demo E2E smoke test against ${API_URL}...`);

  const health = await req('GET', '/health');
  assert.equal(health.status, 200, `/health failed: ${JSON.stringify(health.body)}`);
  assert.equal(health.body?.status, 'ok');
  console.log('1. GET /health -> 200 ok');

  const ready = await req('GET', '/ready');
  assert.equal(ready.status, 200, `/ready failed: ${JSON.stringify(ready.body)}`);
  assert.equal(ready.body?.status, 'ready');
  console.log('2. GET /ready -> 200 ready (Postgres + Redis OK)');

  if (DEMO_ORIGIN) {
    const corsCheck = await req('GET', '/api/v1/public/auth/config', { origin: DEMO_ORIGIN });
    assert.equal(corsCheck.headers.get('access-control-allow-origin'), DEMO_ORIGIN, 'CORS header mismatch for DEMO_ORIGIN');
    console.log(`3. CORS allowlist verified for ${DEMO_ORIGIN}`);
  }

  // Super Admin login & create a temporary demo trial school
  const superLogin = await req('POST', '/api/v1/public/auth/login/super', {
    body: { username: SUPER_USER, password: SUPER_PASSWORD },
  });
  assert.equal(superLogin.status, 200, `Super login failed: ${JSON.stringify(superLogin.body)}`);
  const superTok = superLogin.body.token;
  console.log('4. Super Admin sign-in OK');

  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const createdSchool = await req('POST', '/api/v1/super/schools', {
    token: superTok,
    body: {
      name: `Smoke Demo School ${suffix}`,
      city: 'Bhopal',
      planName: 'Standard',
      adminName: 'Demo Principal',
      status: 'ACTIVE',
    },
  });
  assert.equal(createdSchool.status, 201, `Create school failed: ${JSON.stringify(createdSchool.body)}`);
  const schoolCode = createdSchool.body.credentials.schoolCode;
  const adminTempPw = createdSchool.body.credentials.tempPassword;
  console.log(`5. Created school ${schoolCode} from Super Admin`);

  // School Admin login + forced password change
  const schoolLogin = await req('POST', '/api/v1/public/auth/login/institution', {
    body: { schoolCode, username: 'principal', password: adminTempPw },
  });
  assert.equal(schoolLogin.status, 200, `School admin login failed: ${JSON.stringify(schoolLogin.body)}`);
  let adminTok = schoolLogin.body.token;
  if (schoolLogin.body.user?.mustChangePassword) {
    const newAdminPw = `AdminNew@${suffix}99`;
    const ch = await req('POST', '/api/v1/public/auth/change-password', {
      token: adminTok,
      body: { currentPassword: adminTempPw, newPassword: newAdminPw },
    });
    assert.equal(ch.status, 200);
    adminTok = ch.body.token;
  }
  console.log('6. School Admin login & password rotation OK');

  // Create teacher (one-time tempPassword returned)
  const teacherRes = await req('POST', '/api/v1/school/staff', {
    token: adminTok,
    body: { name: 'Demo Teacher', role: 'TEACHER', subject: 'Mathematics', phone: '9826990001' },
  });
  assert.equal(teacherRes.status, 201, `Create teacher failed: ${JSON.stringify(teacherRes.body)}`);
  const teacherUsername = teacherRes.body.staff.username;
  const teacherTempPw = teacherRes.body.tempPassword;
  assert.ok(teacherTempPw, 'Expected one-time tempPassword on teacher create');

  // Create class + allocation
  const clsRes = await req('POST', '/api/v1/school/classes', {
    token: adminTok,
    body: { name: 'Class 9-A', classTeacherId: teacherRes.body.staff.id },
  });
  assert.equal(clsRes.status, 201, `Create class failed: ${JSON.stringify(clsRes.body)}`);
  const classId = clsRes.body.classSection.id;

  const allocRes = await req('PUT', `/api/v1/school/allocation/${classId}`, {
    token: adminTok,
    body: {
      classTeacherId: teacherRes.body.staff.id,
      subjects: [{ subject: 'Mathematics', teacherId: teacherRes.body.staff.id }],
    },
  });
  assert.equal(allocRes.status, 200, `Allocate teacher failed: ${JSON.stringify(allocRes.body)}`);

  // Create student
  const phone = '9827990001';
  const studentRes = await req('POST', '/api/v1/school/students', {
    token: adminTok,
    body: { name: 'Smoke Student', classId, guardianName: 'Smoke Parent', guardianPhone: phone },
  });
  assert.equal(studentRes.status, 201, `Create student failed: ${JSON.stringify(studentRes.body)}`);
  const studentId = studentRes.body.student.id;
  console.log(`7. Created class, teacher (${teacherUsername}), and student`);

  // Teacher login + forced password change + mark attendance
  const tLogin = await req('POST', '/api/v1/public/auth/login/teacher', {
    body: { schoolCode, username: teacherUsername, password: teacherTempPw },
  });
  assert.equal(tLogin.status, 200, `Teacher temp login failed: ${JSON.stringify(tLogin.body)}`);
  assert.equal(tLogin.body.user.mustChangePassword, true, 'Teacher must be prompted to change temporary password');
  const nextTeacherPw = `Teacher@${suffix}99`;
  const tChange = await req('POST', '/api/v1/public/auth/change-password', {
    token: tLogin.body.token,
    body: { currentPassword: teacherTempPw, newPassword: nextTeacherPw },
  });
  assert.equal(tChange.status, 200);
  const teacherTok = tChange.body.token;

  const today = new Date().toISOString().slice(0, 10);
  const markRes = await req('PUT', `/api/v1/teacher/classes/${classId}/attendance`, {
    token: teacherTok,
    body: { date: today, marks: { [studentId]: 'PRESENT' } },
  });
  assert.equal(markRes.status, 200, `Mark attendance failed: ${JSON.stringify(markRes.body)}`);
  console.log('8. Teacher temp login -> forced password change -> attendance marked OK');

  // Student/Parent Demo OTP 1234 login + view attendance & fee mode
  const otpSend = await req('POST', '/api/v1/public/auth/otp/send', {
    body: { schoolCode, phone },
  });
  assert.equal(otpSend.status, 200);
  const pLogin = await req('POST', '/api/v1/public/auth/login/student', {
    body: { schoolCode, phone, otp: '1234' },
  });
  assert.equal(pLogin.status, 200, `Parent OTP login failed: ${JSON.stringify(pLogin.body)}`);
  const parentTok = pLogin.body.token;

  const att = await req('GET', '/api/v1/student/attendance?limit=15', { token: parentTok });
  assert.equal(att.status, 200);
  assert.ok((att.body.records || []).some((r) => r.date === today && r.status === 'PRESENT'), 'Marked attendance visible to parent');

  const fees = await req('GET', '/api/v1/student/fees', { token: parentTok });
  assert.equal(fees.status, 200);
  console.log(`9. Parent OTP 1234 login -> saw attendance -> fees onlinePaymentsEnabled=${fees.body.onlinePaymentsEnabled}`);
  console.log('ALL DEMO SMOKE CHECKS PASSED.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
