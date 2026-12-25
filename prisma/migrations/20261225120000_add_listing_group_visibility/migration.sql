-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "exclusiveGroupId" TEXT,
ADD COLUMN     "publicAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_exclusiveGroupId_fkey" FOREIGN KEY ("exclusiveGroupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

