import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 25 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<500'],
  },
};

const API = __ENV.API_URL || 'http://127.0.0.1:4000';
const SCHOOL_CODE = __ENV.SCHOOL_CODE || 'SVM-01';
const TEACHER_USER = __ENV.TEACHER_USER || 't.mahesh';
const TEACHER_PASS = __ENV.TEACHER_PASS || '';
const STUDENT_PHONE = __ENV.STUDENT_PHONE || '';
const STUDENT_OTP = __ENV.STUDENT_OTP || '';

export default function () {
  const health = http.get(`${API}/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const plans = http.get(`${API}/api/v1/public/plans`);
  check(plans, { 'plans 200': (r) => r.status === 200 });

  if (TEACHER_PASS) {
    const loginRes = http.post(
      `${API}/api/v1/public/auth/login/teacher`,
      JSON.stringify({ schoolCode: SCHOOL_CODE, username: TEACHER_USER, password: TEACHER_PASS }),
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (check(loginRes, { 'teacher login 200': (r) => r.status === 200 })) {
      const token = loginRes.json('token');
      const clsRes = http.get(`${API}/api/v1/teacher/classes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      check(clsRes, { 'teacher classes 200': (r) => r.status === 200 });
    }
  }

  if (STUDENT_PHONE && STUDENT_OTP) {
    const stuLogin = http.post(
      `${API}/api/v1/public/auth/login/student`,
      JSON.stringify({ schoolCode: SCHOOL_CODE, phone: STUDENT_PHONE, otp: STUDENT_OTP }),
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (check(stuLogin, { 'student login 200': (r) => r.status === 200 })) {
      const token = stuLogin.json('token');
      const authHeaders = { headers: { Authorization: `Bearer ${token}` } };
      check(http.get(`${API}/api/v1/student/overview`, authHeaders), { 'overview 200': (r) => r.status === 200 });
      check(http.get(`${API}/api/v1/student/fees`, authHeaders), { 'fees 200': (r) => r.status === 200 });
    }
  }

  sleep(0.5);
}
