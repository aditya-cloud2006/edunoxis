#!/usr/bin/env bash
set -euo pipefail

# Restore a custom-format pg_dump archive into TARGET_DATABASE_URL.
# Usage: TARGET_DATABASE_URL="postgresql://..." ./scripts/restore-postgres.sh ./backups/edunoxis_20261126.dump

BACKUP_FILE="${1:-}"
TARGET_URL="${TARGET_DATABASE_URL:-}"

if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "Usage: TARGET_DATABASE_URL=<url> $0 <path-to-dump-file>" >&2
  exit 1
fi

if [ -z "$TARGET_URL" ]; then
  echo "ERROR: TARGET_DATABASE_URL environment variable is required." >&2
  exit 1
fi

echo "Restoring ${BACKUP_FILE} into target database..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TARGET_URL" "$BACKUP_FILE"
echo "Restore complete."
