#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup with optional S3 upload and local retention pruning.
# Required env: DATABASE_URL (e.g. postgresql://user:pass@host:5432/db)
# Optional env: BACKUP_DIR (default ./backups), RETENTION_DAYS (default 14), S3_BACKUP_BUCKET

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d_%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/edunoxis_${STAMP}.dump"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "Starting PostgreSQL backup -> ${OUT_FILE}"
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$OUT_FILE"

if [ -n "${S3_BACKUP_BUCKET:-}" ]; then
  if command -v aws >/dev/null 2>&1; then
    echo "Uploading backup to s3://${S3_BACKUP_BUCKET}/postgres/"
    aws s3 cp "$OUT_FILE" "s3://${S3_BACKUP_BUCKET}/postgres/$(basename "$OUT_FILE")" \
      ${S3_ENDPOINT:+--endpoint-url "$S3_ENDPOINT"}
  else
    echo "WARNING: S3_BACKUP_BUCKET set but aws CLI is not installed." >&2
  fi
fi

echo "Pruning backups older than ${RETENTION_DAYS} days in ${BACKUP_DIR}"
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'edunoxis_*.dump' -mtime "+${RETENTION_DAYS}" -delete || true

echo "Backup complete: ${OUT_FILE} ($(du -h "$OUT_FILE" | cut -f1))"
