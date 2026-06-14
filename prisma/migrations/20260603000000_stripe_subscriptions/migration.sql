-- Link orders and user plans to Stripe subscriptions/customers so renewal
-- (invoice.paid) and cancellation (customer.subscription.deleted) webhooks
-- can locate the correct records for recurring (subscription-mode) plans.

ALTER TABLE "orders" ADD COLUMN "providerCustomerId" TEXT;
ALTER TABLE "orders" ADD COLUMN "providerSubscriptionId" TEXT;

ALTER TABLE "user_plans" ADD COLUMN "providerCustomerId" TEXT;
ALTER TABLE "user_plans" ADD COLUMN "providerSubscriptionId" TEXT;
ALTER TABLE "user_plans" ADD COLUMN "canceledAt" TIMESTAMP(3);

CREATE INDEX "user_plans_providerSubscriptionId_idx" ON "user_plans"("providerSubscriptionId");
