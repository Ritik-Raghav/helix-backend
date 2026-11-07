-- CreateTable
CREATE TABLE "comms"."Lead" (
    "id" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "source" TEXT NOT NULL,
    "assessmentEnc" BYTEA NOT NULL,
    "consentVersion" TEXT NOT NULL,
    "contactConsentAt" TIMESTAMP(3) NOT NULL,
    "marketingConsentAt" TIMESTAMP(3),
    "utm" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_email_idx" ON "comms"."Lead"("email");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "comms"."Lead"("createdAt" DESC);

