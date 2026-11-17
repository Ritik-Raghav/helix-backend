-- A retried send from the same device is stored once.
ALTER TABLE "comms"."Message" ADD COLUMN "clientRef" UUID;
CREATE UNIQUE INDEX "Message_threadId_clientRef_key" ON "comms"."Message"("threadId", "clientRef");
