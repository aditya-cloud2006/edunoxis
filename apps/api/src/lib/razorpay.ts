import { env } from '../config/env.js';
import { AppError } from './errors.js';
import { hmacHex, safeEqualHex } from './security.js';

export function requireGateway() {
  if (!env.razorpayEnabled) throw new AppError(501, 'Online payments are not enabled for this deployment', 'PAYMENTS_NOT_CONFIGURED');
}

/** Creates an order at Razorpay. Amount is in rupees here; the gateway needs paise. */
export async function createGatewayOrder(input: { amountRupees: number; receipt: string; notes: Record<string, string> }): Promise<{ id: string }> {
  requireGateway();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64'),
      },
      body: JSON.stringify({ amount: input.amountRupees * 100, currency: 'INR', receipt: input.receipt.slice(0, 40), notes: input.notes }),
      signal: ac.signal,
    });
    if (!r.ok) throw new AppError(502, 'Payment gateway rejected the request', 'GATEWAY_ERROR');
    const data = (await r.json()) as { id?: string };
    if (!data.id) throw new AppError(502, 'Payment gateway returned an invalid response', 'GATEWAY_ERROR');
    return { id: data.id };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError(502, 'Payment gateway is unreachable, try again', 'GATEWAY_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

/** Checkout signature returned to the client after payment: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  return safeEqualHex(hmacHex(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), signature);
}

/** Server-to-server webhook signature: HMAC_SHA256(raw body, webhook secret). */
export function verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  return safeEqualHex(hmacHex(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);
}
