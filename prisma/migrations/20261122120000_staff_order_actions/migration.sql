ALTER TABLE "care"."OrderStatusEvent" ADD COLUMN "staffUserId" UUID;
ALTER TABLE "care"."RingOrderDetails" ADD COLUMN "sizingKitSentAt" TIMESTAMP(3);

CREATE INDEX "OrderStatusEvent_staffUserId_idx" ON "care"."OrderStatusEvent"("staffUserId");

ALTER TABLE "care"."OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_staffUserId_fkey" FOREIGN KEY ("staffUserId") REFERENCES "identity"."StaffUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
