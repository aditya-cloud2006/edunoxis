# Edunoxis PostgreSQL Backup, PITR & Restore Drill Runbook

## 1. Daily Logical Backups (Self-Hosted / Docker)

Use [backup-postgres.sh](file:///c:/Users/Aditya%20kumar/Downloads/edunoxis-production-patch/edunoxis-work/scripts/backup-postgres.sh) via cron or systemd timer:

```bash
0 2 * * * DATABASE_URL="$DATABASE_URL" BACKUP_DIR="/var/backups/edunoxis" S3_BACKUP_BUCKET="edunoxis-backups" /opt/edunoxis/scripts/backup-postgres.sh >> /var/log/edunoxis-backup.log 2>&1
```

## 2. Continuous Point-In-Time Recovery (PITR) in Production

For zero-to-seconds RPO on Managed Postgres (RDS / Cloud SQL / Neon / Crunchy):
- Enable automated daily base snapshots with **WAL archiving** (Point-In-Time Recovery, 7–35 day window).
- Encrypt snapshots and WAL buckets with KMS.
- Protect backup S3 buckets with **Object Lock / Versioning** to prevent ransomware deletion.

## 3. Restore Verification Drill

Never trust an untested backup. Run quarterly (and before major schema upgrades) into an isolated scratch database:

```bash
psql "$ADMIN_DATABASE_URL" -c "CREATE DATABASE erp_restore_drill;"
TARGET_DATABASE_URL="postgresql://user:pass@host:5432/erp_restore_drill" ./scripts/restore-postgres.sh ./backups/edunoxis_latest.dump
psql "postgresql://user:pass@host:5432/erp_restore_drill" -c "SELECT count(*) AS schools FROM \"School\"; SELECT count(*) AS students FROM \"Student\"; SELECT count(*) AS payments FROM \"FeePayment\";"
```
