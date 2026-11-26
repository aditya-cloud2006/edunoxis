-- Production hardening:
--   * account security columns (token revocation, forced password change, lockout)
--   * payment ledger + gateway orders (fee payments can no longer be self-declared)
--   * atomic per-tenant counters (admission / receipt / username sequences)
--   * normalised exam marks + academic year
--   * idempotent fee generation (unique invoice per student per month)

-- CreateEnum
CREATE TYPE "FeeOrderStatus" AS ENUM ('CREATED', 'PAID', 'FAILED');

-- AlterTable
ALTER TABLE "School" ADD COLUMN "academicYear" TEXT NOT NULL DEFAULT '2026-27';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "failedLogins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lockedUntil" TIMESTAMP(3),
ADD COLUMN "lastLoginAt" TIMESTAMP(3);

-- Guard: the unique index below fails on duplicate invoices; surface a readable error instead.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "FeeInvoice" GROUP BY "schoolId", "studentId", "month" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate FeeInvoice rows exist for the same (schoolId, studentId, month). Merge them manually before running this migration.';
  END IF;
END $$;

-- CreateIndex
CREATE UNIQUE INDEX "FeeInvoice_schoolId_studentId_month_key" ON "FeeInvoice"("schoolId", "studentId", "month");
CREATE INDEX "FeeInvoice_schoolId_status_dueDate_idx" ON "FeeInvoice"("schoolId", "status", "dueDate");

-- CreateTable
CREATE TABLE "Counter" (
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Counter_pkey" PRIMARY KEY ("scope","key")
);

-- CreateTable
CREATE TABLE "FeePayment" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "receiptNo" TEXT NOT NULL,
    "gatewayOrderId" TEXT,
    "gatewayPaymentId" TEXT,
    "collectedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeeOrder" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "gatewayOrderId" TEXT NOT NULL,
    "status" "FeeOrderStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeeOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamMark" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "examName" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 100,
    "enteredById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamMark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FeePayment_schoolId_receiptNo_key" ON "FeePayment"("schoolId", "receiptNo");
CREATE UNIQUE INDEX "FeePayment_gatewayPaymentId_key" ON "FeePayment"("gatewayPaymentId");
CREATE INDEX "FeePayment_schoolId_invoiceId_idx" ON "FeePayment"("schoolId", "invoiceId");
CREATE INDEX "FeePayment_schoolId_createdAt_idx" ON "FeePayment"("schoolId", "createdAt");
CREATE UNIQUE INDEX "FeeOrder_gatewayOrderId_key" ON "FeeOrder"("gatewayOrderId");
CREATE INDEX "FeeOrder_schoolId_invoiceId_idx" ON "FeeOrder"("schoolId", "invoiceId");
CREATE UNIQUE INDEX "ExamMark_schoolId_academicYear_examName_studentId_subject_key" ON "ExamMark"("schoolId", "academicYear", "examName", "studentId", "subject");
CREATE INDEX "ExamMark_schoolId_academicYear_examName_idx" ON "ExamMark"("schoolId", "academicYear", "examName");
CREATE INDEX "ExamMark_schoolId_studentId_idx" ON "ExamMark"("schoolId", "studentId");

-- AddForeignKey
ALTER TABLE "FeePayment" ADD CONSTRAINT "FeePayment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeePayment" ADD CONSTRAINT "FeePayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "FeeInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FeeOrder" ADD CONSTRAINT "FeeOrder_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FeeOrder" ADD CONSTRAINT "FeeOrder_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "FeeInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamMark" ADD CONSTRAINT "ExamMark_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamMark" ADD CONSTRAINT "ExamMark_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: keep the ledger invariant (FeeInvoice.paid == SUM(FeePayment.amount)) for pre-existing data.
INSERT INTO "FeePayment" ("id", "schoolId", "invoiceId", "amount", "mode", "receiptNo", "createdAt")
SELECT 'legacy_' || "id", "schoolId", "id", "paid", COALESCE(NULLIF("mode", '-'), 'Legacy'), 'LEG-' || "id", COALESCE("paidAt", "createdAt")
FROM "FeeInvoice"
WHERE "paid" > 0;
