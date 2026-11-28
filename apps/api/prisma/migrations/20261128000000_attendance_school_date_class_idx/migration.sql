-- Composite index for whole-school per-day and date-range attendance aggregation queries.
CREATE INDEX "AttendanceRecord_schoolId_date_classId_idx" ON "AttendanceRecord"("schoolId", "date", "classId");
