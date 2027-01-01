-- Big Shift Energy Step 1: multi-tenant schema + row-level security.
-- Census is counts only. No resident names or resident health fields.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  current_facility_id uuid,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  state_code text NOT NULL DEFAULT 'PA',
  rules_mode text NOT NULL DEFAULT 'pa' CHECK (rules_mode IN ('pa', 'custom')),
  beds integer NOT NULL DEFAULT 0 CHECK (beds >= 0),
  billing_status text NOT NULL DEFAULT 'trialing'
    CHECK (billing_status IN ('trialing', 'active', 'past_due', 'canceled', 'founding')),
  custom_minimums jsonb NOT NULL DEFAULT '{}'::jsonb,
  calendar_month text,
  schedule_label text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE facility_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (facility_id, name)
);

CREATE TABLE facility_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner_admin', 'scheduler', 'staff', 'agency')),
  staff_role text CHECK (staff_role IS NULL OR staff_role IN ('RN', 'LPN', 'CNA')),
  agency_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, facility_id)
);

CREATE TABLE staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('RN', 'LPN', 'CNA')),
  kind text NOT NULL DEFAULT 'regular' CHECK (kind IN ('regular', 'agency')),
  email text,
  email_alerts_enabled boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE assignments (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('RN', 'LPN', 'CNA')),
  zone text NOT NULL,
  shift text NOT NULL CHECK (shift IN ('1', '2', '3')),
  date date NOT NULL,
  length numeric NOT NULL CHECK (length IN (1, 0.5)),
  kind text NOT NULL CHECK (kind IN ('regular', 'agency')),
  called_off boolean NOT NULL DEFAULT false,
  ncns boolean NOT NULL DEFAULT false,
  canceled boolean NOT NULL DEFAULT false,
  pto boolean NOT NULL DEFAULT false,
  pto_kind text,
  shift_window text,
  tag text
);

CREATE TABLE census_days (
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  date date NOT NULL,
  census_count integer NOT NULL CHECK (census_count >= 0),
  PRIMARY KEY (facility_id, date)
);

CREATE TABLE call_offs (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL,
  date date NOT NULL,
  shift text NOT NULL,
  zone text NOT NULL,
  source text NOT NULL,
  kind text
);

CREATE TABLE extra_hours (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('regular', 'agency', 'facility')),
  hours numeric NOT NULL,
  note text
);

CREATE TABLE chat_messages (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  thread_id text NOT NULL,
  channel text,
  persona text,
  sender jsonb NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  shift_tag text
);

CREATE TABLE announcements (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  priority text,
  created_at timestamptz NOT NULL DEFAULT now(),
  email_alert_status text
);

CREATE TABLE pto_requests (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('PTO', 'Unpaid Time Off')),
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'declined')),
  staff_name text NOT NULL,
  role text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  shift text NOT NULL,
  zone text NOT NULL,
  note text NOT NULL DEFAULT ''
);

CREATE TABLE invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  audience text NOT NULL CHECK (audience IN ('staff', 'agency', 'admin')),
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (facility_id, audience)
);

CREATE TABLE email_alert_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  kind text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL UNIQUE REFERENCES facilities(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trialing'
    CHECK (status IN ('trialing', 'active', 'past_due', 'canceled', 'founding')),
  plan text,
  stripe_customer_id text,
  stripe_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE shift_requests (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  payload jsonb NOT NULL
);

CREATE TABLE urgent_needs (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  payload jsonb NOT NULL
);

CREATE TABLE agency_posts (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  payload jsonb NOT NULL
);

CREATE TABLE agency_sync_log (
  id text PRIMARY KEY,
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  payload jsonb NOT NULL
);

CREATE TABLE shift_buffers (
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  shift text NOT NULL CHECK (shift IN ('1', '2', '3')),
  payload jsonb NOT NULL,
  PRIMARY KEY (facility_id, shift)
);

CREATE INDEX assignments_facility_date_idx ON assignments (facility_id, date);
CREATE INDEX staff_facility_idx ON staff (facility_id);
CREATE INDEX memberships_user_idx ON facility_memberships (user_id);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- Tenant helper: fail closed when app.facility_id is unset.
CREATE OR REPLACE FUNCTION app_facility_id() RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.facility_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_bypass_rls() RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_setting('app.bypass_rls', true) = 'on'
$$;

DO $$
DECLARE
  tenant_table text;
BEGIN
  FOREACH tenant_table IN ARRAY ARRAY[
    'facility_units',
    'staff',
    'assignments',
    'census_days',
    'call_offs',
    'extra_hours',
    'chat_messages',
    'announcements',
    'pto_requests',
    'invite_codes',
    'email_alert_log',
    'subscriptions',
    'shift_requests',
    'urgent_needs',
    'agency_posts',
    'agency_sync_log',
    'shift_buffers'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tenant_table);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
         USING (app_bypass_rls() OR facility_id = app_facility_id())
         WITH CHECK (app_bypass_rls() OR facility_id = app_facility_id())',
      tenant_table
    );
  END LOOP;
END $$;

ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities FORCE ROW LEVEL SECURITY;
CREATE POLICY facilities_isolation ON facilities
  USING (
    app_bypass_rls()
    OR id = app_facility_id()
    OR id IN (SELECT facility_id FROM facility_memberships WHERE user_id = app_user_id())
  )
  WITH CHECK (app_bypass_rls() OR id = app_facility_id());

ALTER TABLE facility_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY memberships_isolation ON facility_memberships
  USING (
    app_bypass_rls()
    OR user_id = app_user_id()
    OR facility_id = app_facility_id()
  )
  WITH CHECK (
    app_bypass_rls()
    OR facility_id = app_facility_id()
    OR user_id = app_user_id()
  );
