-- Fixes schema drift: User.googleId / User.avatarUrl existed in schema.prisma but were never migrated.
ALTER TABLE "User" ADD COLUMN "googleId" TEXT,
ADD COLUMN "avatarUrl" TEXT;

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
CREATE INDEX "User_schoolId_email_idx" ON "User"("schoolId", "email");
CREATE INDEX "User_email_idx" ON "User"("email");
