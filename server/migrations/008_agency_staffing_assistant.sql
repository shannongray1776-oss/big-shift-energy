-- AI Staffing Assistant: per-building inbound addresses, confirmation queue, and audit log.
-- Census remains counts only. Full email bodies are not stored.

ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS agency_sync_trial boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS agency_inbound_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  address text NOT NULL,
  local_part text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS agency_inbound_addresses_address_uidx
  ON agency_inbound_addresses (lower(address));
CREATE INDEX IF NOT EXISTS agency_inbound_addresses_facility_active_idx
  ON agency_inbound_addresses (facility_id)
  WHERE active;

CREATE TABLE IF NOT EXISTS agency_inbound_log (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  resend_email_id text,
  recipient text NOT NULL,
  sender text,
  subject text,
  parse_type text,
  outcome text NOT NULL,
  detail text,
  confirmation_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS agency_inbound_log_email_uidx
  ON agency_inbound_log (facility_id, resend_email_id)
  WHERE resend_email_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS agency_confirmations (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  inbound_log_id text,
  kind text NOT NULL CHECK (kind IN ('confirmation', 'cancellation', 'other')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'dismissed')),
  worker_name text,
  credential text,
  shift_date date,
  shift text,
  unit text,
  agency_name text,
  confidence numeric,
  matched_need boolean NOT NULL DEFAULT false,
  matched_assignment_id text,
  time_label text,
  shift_window text,
  parsed jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid
);

CREATE INDEX IF NOT EXISTS agency_confirmations_facility_status_idx
  ON agency_confirmations (facility_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS resend_webhook_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE
  tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'agency_inbound_addresses',
    'agency_inbound_log',
    'agency_confirmations'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tenant_table);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
         USING (app_bypass_rls() OR facility_id = app_facility_id())
         WITH CHECK (app_bypass_rls() OR facility_id = app_facility_id())',
      tenant_table
    );
  END LOOP;
END $$;
