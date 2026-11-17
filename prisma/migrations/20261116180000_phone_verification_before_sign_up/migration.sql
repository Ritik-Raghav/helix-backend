-- The number is verified on the registration form, before the account exists.
ALTER TABLE "identity"."OtpChallenge" ALTER COLUMN "guestId" DROP NOT NULL;
ALTER TABLE "identity"."OtpChallenge" ADD COLUMN "verifiedAt" TIMESTAMP(3);
CREATE INDEX "OtpChallenge_destination_createdAt_idx" ON "identity"."OtpChallenge"("destination", "createdAt");
