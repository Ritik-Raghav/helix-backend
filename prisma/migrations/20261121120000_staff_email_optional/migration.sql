-- A practitioner can be listed without a work email. Staff who sign in to the console still need one (enforced by the API).
ALTER TABLE "identity"."StaffUser" ALTER COLUMN "email" DROP NOT NULL;
