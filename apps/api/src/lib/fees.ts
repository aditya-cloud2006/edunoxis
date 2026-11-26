import type { Prisma } from '@prisma/client';
import { AppError } from './errors.js';
import { nextSeq } from './sequence.js';

export interface PaymentInput {
  schoolId: string;
  invoiceId: string;
  amount: number;
  mode: string;
  collectedById?: string | null;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  /** Gateway captures cannot be refused after the fact, so they are recorded even if the invoice was settled meanwhile. */
  allowOverpay?: boolean;
}

/**
 * The ONLY code path that changes money on an invoice. Runs inside the caller's transaction, row-locks the invoice,
 * appends an immutable FeePayment and recomputes FeeInvoice.paid from the ledger.
 * Idempotent for gateway payments (same gatewayPaymentId => returns the original payment).
 */
export async function recordPayment(tx: Prisma.TransactionClient, p: PaymentInput) {
  if (p.gatewayPaymentId) {
    const dup = await tx.feePayment.findUnique({ where: { gatewayPaymentId: p.gatewayPaymentId } });
    if (dup) {
      const invoice = await tx.feeInvoice.findUniqueOrThrow({ where: { id: dup.invoiceId } });
      return { payment: dup, invoice, duplicate: true };
    }
  }

  await tx.$queryRaw`SELECT "id" FROM "FeeInvoice" WHERE "id" = ${p.invoiceId} AND "schoolId" = ${p.schoolId} FOR UPDATE`;
  const inv = await tx.feeInvoice.findFirst({ where: { id: p.invoiceId, schoolId: p.schoolId } });
  if (!inv) throw new AppError(404, 'Fee invoice not found', 'NOT_FOUND');

  const remaining = inv.total - inv.paid;
  if (!p.allowOverpay) {
    if (remaining <= 0) throw new AppError(409, 'This invoice is already fully paid', 'ALREADY_PAID');
    if (p.amount > remaining) throw new AppError(400, `Amount exceeds the balance due (${remaining})`, 'AMOUNT_EXCEEDS_DUE');
  }

  const year = new Date().getFullYear() % 100;
  const seq = await nextSeq(tx, 'receipt', p.schoolId);
  const receiptNo = `RCP-${year}-${String(seq).padStart(6, '0')}`;

  const payment = await tx.feePayment.create({
    data: {
      schoolId: p.schoolId,
      invoiceId: inv.id,
      amount: p.amount,
      mode: p.mode,
      receiptNo,
      gatewayOrderId: p.gatewayOrderId ?? null,
      gatewayPaymentId: p.gatewayPaymentId ?? null,
      collectedById: p.collectedById ?? null,
    },
  });

  const agg = await tx.feePayment.aggregate({ where: { invoiceId: inv.id }, _sum: { amount: true } });
  const paid = agg._sum.amount ?? 0;
  const invoice = await tx.feeInvoice.update({
    where: { id: inv.id },
    data: { paid, status: paid >= inv.total ? 'PAID' : 'PARTIAL', mode: p.mode, receiptNo, paidAt: new Date() },
  });
  return { payment, invoice, duplicate: false, overpaid: paid > inv.total };
}
