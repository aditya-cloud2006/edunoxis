-- Sync User.passwordHash default '' with schema.prisma (for Google-only / passwordless accounts)
ALTER TABLE "User" ALTER COLUMN "passwordHash" SET DEFAULT '';
