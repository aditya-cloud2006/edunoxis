import crypto from 'node:crypto';

process.env.PORT = process.env.PORT || '4005';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-jwt-secret-e2e-test-jwt-secret';
process.env.ALLOW_DEMO_OTP = 'true';
process.env.SIGNUP_ENABLED = 'true';
process.env.RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_e2e';
process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'e2e_razorpay_secret_key';
process.env.RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'e2e_webhook_secret';
process.env.CORS_ORIGINS =
  'http://127.0.0.1:5183,http://127.0.0.1:5184,http://127.0.0.1:5185,http://127.0.0.1:5186,http://127.0.0.1:5187,http://127.0.0.1:5188,http://localhost:5183,http://localhost:5184,http://localhost:5185,http://localhost:5186,http://localhost:5187,http://localhost:5188';
process.env.LOG_LEVEL = 'warn';

const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
  if (String(url).includes('api.razorpay.com/v1/orders')) {
    const id = `order_e2e_${crypto.randomBytes(5).toString('hex')}`;
    return new Response(JSON.stringify({ id }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return realFetch(url as RequestInfo, init);
}) as typeof fetch;

async function main() {
  const { connectRedisQuick } = await import('../apps/api/src/lib/redis.js');
  const { createApp } = await import('../apps/api/src/app.js');
  await connectRedisQuick(5000);
  const app = createApp();
  const port = Number(process.env.PORT);
  app.listen(port, '127.0.0.1', () => {
    console.log(`E2E API listening on http://127.0.0.1:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
