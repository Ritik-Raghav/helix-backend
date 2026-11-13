-- CreateEnum
CREATE TYPE "care"."ConsultationKind" AS ENUM ('INITIAL', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "care"."ConsultationCanceller" AS ENUM ('GUEST', 'STAFF');

-- AlterTable
ALTER TABLE "care"."Consultation" DROP COLUMN "purpose",
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledBy" "care"."ConsultationCanceller",
ADD COLUMN     "endedAt" TIMESTAMP(3),
ADD COLUMN     "guestJoinedAt" TIMESTAMP(3),
ADD COLUMN     "kind" "care"."ConsultationKind" NOT NULL DEFAULT 'INITIAL',
ADD COLUMN     "phoneFallbackRequestedAt" TIMESTAMP(3),
ADD COLUMN     "practitionerJoinedAt" TIMESTAMP(3),
ADD COLUMN     "purposeEnc" BYTEA,
ADD COLUMN     "rescheduleCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "videoProvider" TEXT;

-- CreateTable
CREATE TABLE "care"."PractitionerAvailability" (
    "id" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "weekday" SMALLINT NOT NULL,
    "startMinute" SMALLINT NOT NULL,
    "endMinute" SMALLINT NOT NULL,
    "timezone" TEXT NOT NULL,
    "validFrom" DATE,
    "validUntil" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PractitionerAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care"."PractitionerTimeOff" (
    "id" UUID NOT NULL,
    "staffId" UUID NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PractitionerTimeOff_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PractitionerAvailability_staffId_weekday_idx" ON "care"."PractitionerAvailability"("staffId", "weekday");

-- CreateIndex
CREATE INDEX "PractitionerTimeOff_staffId_startsAt_idx" ON "care"."PractitionerTimeOff"("staffId", "startsAt");

-- AddForeignKey
ALTER TABLE "care"."PractitionerAvailability" ADD CONSTRAINT "PractitionerAvailability_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "identity"."StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care"."PractitionerTimeOff" ADD CONSTRAINT "PractitionerTimeOff_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "identity"."StaffUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Weekly hours must be a real window within one day
ALTER TABLE "care"."PractitionerAvailability"
  ADD CONSTRAINT "PractitionerAvailability_weekday_check" CHECK ("weekday" BETWEEN 1 AND 7),
  ADD CONSTRAINT "PractitionerAvailability_window_check" CHECK ("startMinute" >= 0 AND "endMinute" <= 1440 AND "startMinute" < "endMinute");

ALTER TABLE "care"."PractitionerTimeOff"
  ADD CONSTRAINT "PractitionerTimeOff_window_check" CHECK ("startsAt" < "endsAt");

-- One active consultation per guest and programme
CREATE UNIQUE INDEX "Consultation_active_per_programme_key" ON "care"."Consultation"("guestId", "programmeId")
  WHERE "status" IN ('BOOKED', 'WAITING_ROOM', 'IN_PROGRESS', 'PRACTITIONER_DELAYED');

-- Practitioner day lists
CREATE INDEX "Consultation_practitionerId_status_idx" ON "care"."Consultation"("practitionerId", "status");
