-- AlterTable
ALTER TABLE "Site" ADD COLUMN     "orgId" TEXT;

-- CreateIndex
CREATE INDEX "Site_orgId_updatedAt_idx" ON "Site"("orgId", "updatedAt" DESC);
