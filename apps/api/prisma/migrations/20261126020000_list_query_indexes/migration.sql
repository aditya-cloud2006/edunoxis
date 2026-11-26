-- Index-backed pagination for the two hottest admin lists (students by class/roll, fees newest-first with status filter).
CREATE INDEX "Student_schoolId_classId_roll_idx" ON "Student"("schoolId", "classId", "roll");
CREATE INDEX "FeeInvoice_schoolId_createdAt_idx" ON "FeeInvoice"("schoolId", "createdAt");
CREATE INDEX "FeeInvoice_schoolId_status_createdAt_idx" ON "FeeInvoice"("schoolId", "status", "createdAt");
