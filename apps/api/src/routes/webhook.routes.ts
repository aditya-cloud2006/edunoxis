import express, { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../lib/errors.js';
import { recordPayment } from '../lib/fees.js';
import { verifyWebhookSignature } from '../lib/razorpay.js';
import { recordAudit } from '../lib/audit.js';
import { logger } from '../lib/logger.js';

export const webhookRouter = Router();

/**
 * Razorpay -> us. Mounted BEFORE express.json() because the HMAC must be computed over the exact raw bytes.
 * This is the source of truth for money: it still credits the invoice if the parent closed the app before /fees/verify.
 * Idempotent (gatewayPaymentId is unique) so Razorpay's retries are harmless.
 */
webhookRouter.post(
  '/razorpay',
  express.raw({ type: '*/*', limit: '256kb' }),
  asyncHandler(async (req, res) => {
    const sig = String(req.headers['x-razorpay-signature'] || '');
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !sig || !verifyWebhookSignature(raw, sig)) return res.status(400).json({ error: 'Invalid signature' });

    let evt: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } } } };
    try {
      evt = JSON.parse(raw.toString('utf8'));
    } catch {
      return res.status(400).json({ error: 'Bad payload' });
    }
    if (evt.event !== 'payment.captured' && evt.event !== 'order.paid') return res.json({ ignored: true });

    const p = evt.payload?.payment?.entity;
    if (!p?.id || !p.order_id) return res.json({ ignored: true });

    const order = await prisma.feeOrder.findUnique({ where: { gatewayOrderId: p.order_id } });
    if (!order) return res.json({ ignored: true });
    if (p.amount !== order.amount * 100) {
      logger.error('webhook_amount_mismatch', { orderId: order.id, expectedPaise: order.amount * 100, gotPaise: p.amount });
      return res.json({ ignored: true });
    }

    const out = await prisma.$transaction(async (tx) => {
      const r = await recordPayment(tx, { schoolId: order.schoolId, invoiceId: order.invoiceId, amount: order.amount, mode: 'Online', gatewayOrderId: p.order_id, gatewayPaymentId: p.id!, allowOverpay: true });
      await tx.feeOrder.update({ where: { id: order.id }, data: { status: 'PAID' } });
      return r;
    });
    if (!out.duplicate) {
      await recordAudit({ schoolId: order.schoolId, actorId: 'gateway', actorRole: 'SYSTEM', action: 'WEBHOOK_FEE_PAYMENT', entity: 'FeeInvoice', entityId: order.invoiceId, meta: { receiptNo: out.payment.receiptNo, overpaid: out.overpaid ?? false } });
    }
    res.json({ ok: true });
  })
);
