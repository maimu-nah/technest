-- AddOrderStockApplied

ALTER TABLE "Order" ADD COLUMN "stockApplied" BOOLEAN NOT NULL DEFAULT false;

-- Orders that already had a Stripe payment intent were confirmed through the
-- webhook, which decremented stock. Mark them so later refunds/cancellations
-- can restore stock exactly once.
UPDATE "Order"
SET "stockApplied" = true
WHERE "stripePaymentIntentId" IS NOT NULL
  AND "status" IN ('confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered');
