-- CreateEnum
CREATE TYPE "ListingFreshness" AS ENUM ('OK', 'TO_VERIFY', 'LIKELY_OBSOLETE');

-- CreateEnum
CREATE TYPE "LinkCheckOutcome" AS ENUM ('OK', 'REDIRECT', 'NOT_FOUND', 'BLOCKED', 'TIMEOUT', 'UNKNOWN');

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "freshness" "ListingFreshness" NOT NULL DEFAULT 'OK',
ADD COLUMN     "lastCheckOutcome" "LinkCheckOutcome",
ADD COLUMN     "lastVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "nextCheckAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Listing_status_nextCheckAt_idx" ON "Listing"("status", "nextCheckAt");

