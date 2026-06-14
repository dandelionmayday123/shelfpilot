-- CreateEnum
CREATE TYPE "PlatformRole" AS ENUM ('none', 'superadmin');

-- AlterTable: platform-wide identity + per-member shared-pool spend cap
ALTER TABLE "auth_users" ADD COLUMN "platformRole" "PlatformRole" NOT NULL DEFAULT 'none';
ALTER TABLE "auth_users" ADD COLUMN "companyCreditLimit" DOUBLE PRECISION;
