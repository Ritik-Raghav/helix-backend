-- Phone verification through Twilio Verify: the provider keeps the code, so the hash becomes optional.
ALTER TABLE "identity"."OtpChallenge" ALTER COLUMN "codeHash" DROP NOT NULL;
ALTER TABLE "identity"."OtpChallenge" ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'local';
ALTER TABLE "identity"."OtpChallenge" ADD COLUMN "destination" TEXT;
CREATE INDEX "OtpChallenge_guestId_createdAt_idx" ON "identity"."OtpChallenge"("guestId", "createdAt");
