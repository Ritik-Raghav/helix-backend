-- Harmony invitation requests share the Lead table; staff follow-up gets a status and history.
CREATE TYPE "comms"."LeadForm" AS ENUM ('ASSESSMENT', 'HARMONY');
CREATE TYPE "comms"."LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'CLOSED');

ALTER TABLE "comms"."Lead"
  ADD COLUMN "form" "comms"."LeadForm" NOT NULL DEFAULT 'ASSESSMENT',
  ADD COLUMN "status" "comms"."LeadStatus" NOT NULL DEFAULT 'NEW',
  ADD COLUMN "partySize" TEXT,
  ADD COLUMN "messageEnc" BYTEA,
  ALTER COLUMN "assessmentEnc" DROP NOT NULL;

CREATE INDEX "Lead_form_status_createdAt_idx" ON "comms"."Lead"("form", "status", "createdAt");

CREATE TABLE "comms"."LeadActivity" (
    "id" UUID NOT NULL,
    "leadId" UUID NOT NULL,
    "status" "comms"."LeadStatus" NOT NULL,
    "staffId" UUID NOT NULL,
    "note" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeadActivity_leadId_createdAt_idx" ON "comms"."LeadActivity"("leadId", "createdAt" DESC);

ALTER TABLE "comms"."LeadActivity" ADD CONSTRAINT "LeadActivity_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "comms"."Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comms"."LeadActivity" ADD CONSTRAINT "LeadActivity_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "identity"."StaffUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
