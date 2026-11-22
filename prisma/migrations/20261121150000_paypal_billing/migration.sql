-- PayPal as the payment provider: provider ids on products, subscriptions and payments.
CREATE TYPE "billing"."PaymentProvider" AS ENUM ('PAYPAL', 'STRIPE');

ALTER TABLE "billing"."BillingProduct" ADD COLUMN "paypalProductId" TEXT, ADD COLUMN "paypalPlanId" TEXT;
CREATE UNIQUE INDEX "BillingProduct_paypalPlanId_key" ON "billing"."BillingProduct"("paypalPlanId");

ALTER TABLE "billing"."Subscription" ADD COLUMN "provider" "billing"."PaymentProvider", ADD COLUMN "paypalSubscriptionId" TEXT;
CREATE UNIQUE INDEX "Subscription_paypalSubscriptionId_key" ON "billing"."Subscription"("paypalSubscriptionId");

ALTER TABLE "billing"."Payment" ADD COLUMN "provider" "billing"."PaymentProvider", ADD COLUMN "paypalOrderId" TEXT, ADD COLUMN "paypalCaptureId" TEXT;
CREATE UNIQUE INDEX "Payment_paypalOrderId_key" ON "billing"."Payment"("paypalOrderId");
CREATE UNIQUE INDEX "Payment_paypalCaptureId_key" ON "billing"."Payment"("paypalCaptureId");
