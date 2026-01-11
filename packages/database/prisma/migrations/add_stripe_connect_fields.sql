-- Add Stripe Connect fields to Tenant model
ALTER TABLE "Tenant" ADD COLUMN "stripeAccountId" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "stripeAccountStatus" TEXT DEFAULT 'pending';
ALTER TABLE "Tenant" ADD COLUMN "stripeOnboardingCompleted" BOOLEAN DEFAULT false;
ALTER TABLE "Tenant" ADD COLUMN "stripeChargesEnabled" BOOLEAN DEFAULT false;
ALTER TABLE "Tenant" ADD COLUMN "stripePayoutsEnabled" BOOLEAN DEFAULT false;

-- Create index for faster lookups
CREATE INDEX "Tenant_stripeAccountId_idx" ON "Tenant"("stripeAccountId");
CREATE INDEX "Tenant_stripeAccountStatus_idx" ON "Tenant"("stripeAccountStatus");