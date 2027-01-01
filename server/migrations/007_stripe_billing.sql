-- Stripe subscription statuses, trial dates, and webhook idempotency.
-- Existing founding rows stay valid.

ALTER TABLE facilities DROP CONSTRAINT IF EXISTS facilities_billing_status_check;
ALTER TABLE facilities
  ADD CONSTRAINT facilities_billing_status_check
  CHECK (billing_status IN (
    'trialing',
    'active',
    'past_due',
    'unpaid',
    'canceled',
    'incomplete',
    'incomplete_expired',
    'paused',
    'founding'
  ));

ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN (
    'trialing',
    'active',
    'past_due',
    'unpaid',
    'canceled',
    'incomplete',
    'incomplete_expired',
    'paused',
    'founding'
  ));

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_end timestamptz;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS billing_interval text;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS agency_sync boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);
