-- AlterTable
ALTER TABLE "audit"."ConsentDocument" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "summary" TEXT;

