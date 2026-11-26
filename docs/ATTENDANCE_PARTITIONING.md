# AttendanceRecord Partitioning & High-Volume Query Plan

## Why `AttendanceRecord` Was Not Partitioned In-Place

PostgreSQL requires that every `PRIMARY KEY` and `UNIQUE` constraint on a partitioned table include all partition key columns (`"date"` for monthly range partitioning).

Currently in `apps/api/prisma/schema.prisma`, `AttendanceRecord` uses:
- Single-column primary key `id String @id` (`PRIMARY KEY ("id")`)
- Existing composite unique constraint `@@unique([schoolId, studentId, date])` (already includes `date`)

Because converting a table with `PRIMARY KEY ("id")` into a declarative `PARTITION BY RANGE ("date")` table requires dropping `PRIMARY KEY ("id")` and replacing it with a composite `PRIMARY KEY ("id", "date")`, Prisma's schema model (which queries/updates `AttendanceRecord` by `id` alone in single-column `@id`) cannot represent native PostgreSQL partitioned tables directly without raw SQL migrations and composite PK adjustments.

## Current Production Indexing

Until monthly range partitioning is introduced at scale (>10M attendance rows), `AttendanceRecord` maintains composite indexes covering every hot query path:
- `@@unique([schoolId, studentId, date])` — student attendance uniqueness & single-student lookup
- `@@index([schoolId, date])` — school-wide daily attendance summary (`GET /api/v1/school/attendance/summary`)
- `@@index([schoolId, classId, date])` — class roster marking & 30-day class attendance history (`GET /api/v1/teacher/classes/:classId/attendance/history`)

## Online Partitioning Migration Plan (When Row Count > 5M–10M)

1. Provision a partitioned replacement table during a low-traffic window:
   ```sql
   CREATE TABLE "AttendanceRecord_part" (
     "id" TEXT NOT NULL,
     "schoolId" TEXT NOT NULL,
     "classId" TEXT NOT NULL,
     "studentId" TEXT NOT NULL,
     "date" DATE NOT NULL,
     "status" "AttendanceStatus" NOT NULL,
     "markedById" TEXT NOT NULL,
     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     CONSTRAINT "AttendanceRecord_part_pkey" PRIMARY KEY ("id", "date"),
     CONSTRAINT "AttendanceRecord_part_uniq" UNIQUE ("schoolId", "studentId", "date")
   ) PARTITION BY RANGE ("date");
   ```
2. Pre-create monthly child partitions (`attendance_2026_01`, `attendance_2026_02`, ..., plus a `DEFAULT` partition) and schedule a monthly cron job to create `n+2` months ahead.
3. Backfill in batches by `date`, attach trigger or dual-write, verify row counts, and atomically rename inside a short transaction.
4. Keep at least 24 months hot and archive older partitions to cold object storage after `DETACH PARTITION CONCURRENTLY`.
