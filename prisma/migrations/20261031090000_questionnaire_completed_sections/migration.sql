-- AlterTable
ALTER TABLE "care"."Questionnaire" ADD COLUMN     "completedSections" TEXT[] DEFAULT ARRAY[]::TEXT[];

