-- CreateTable
CREATE TABLE "clinical_drafts"."ConsultationNoteDraft" (
    "id" UUID NOT NULL,
    "consultationId" UUID NOT NULL,
    "guestId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "bodyEnc" BYTEA NOT NULL,
    "status" "clinical_drafts"."DraftStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsultationNoteDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConsultationNoteDraft_consultationId_key" ON "clinical_drafts"."ConsultationNoteDraft"("consultationId");

-- CreateIndex
CREATE INDEX "ConsultationNoteDraft_guestId_status_idx" ON "clinical_drafts"."ConsultationNoteDraft"("guestId", "status");

