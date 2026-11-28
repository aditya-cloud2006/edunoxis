-- Non-breaking multi-tenant institution branding fields
CREATE TYPE "InstitutionType" AS ENUM ('SCHOOL', 'COLLEGE', 'COACHING');

ALTER TABLE "School"
  ADD COLUMN "displayName" TEXT,
  ADD COLUMN "shortName" TEXT,
  ADD COLUMN "tagline" TEXT,
  ADD COLUMN "logoFileId" TEXT,
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "institutionType" "InstitutionType" NOT NULL DEFAULT 'SCHOOL',
  ADD COLUMN "brandColor" TEXT;

-- Backfill existing rows with safe non-empty defaults
UPDATE "School"
SET
  "displayName" = COALESCE(NULLIF(BTRIM("displayName"), ''), "name"),
  "shortName" = COALESCE(
    NULLIF(BTRIM("shortName"), ''),
    UPPER(SUBSTRING(REGEXP_REPLACE("code", '[^A-Za-z0-9]', '', 'g'), 1, 6))
  )
WHERE "displayName" IS NULL OR "shortName" IS NULL;
