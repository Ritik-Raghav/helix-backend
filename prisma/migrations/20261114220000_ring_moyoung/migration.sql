-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ring"."RingMetric" ADD VALUE 'SLEEP_DEEP';
ALTER TYPE "ring"."RingMetric" ADD VALUE 'SLEEP_LIGHT';
ALTER TYPE "ring"."RingMetric" ADD VALUE 'SLEEP_REM';
ALTER TYPE "ring"."RingMetric" ADD VALUE 'SLEEP_AWAKE';
ALTER TYPE "ring"."RingMetric" ADD VALUE 'STRESS';

-- AlterEnum
ALTER TYPE "ring"."RingVendor" ADD VALUE 'MOYOUNG';

