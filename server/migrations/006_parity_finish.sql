ALTER TABLE assignments ADD COLUMN IF NOT EXISTS hours numeric;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS agency_name text;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS custom_tag text;

ALTER TABLE announcements ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (facility_id, endpoint)
);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON push_subscriptions;
CREATE POLICY tenant_isolation ON push_subscriptions
  USING (app_bypass_rls() OR facility_id = app_facility_id())
  WITH CHECK (app_bypass_rls() OR facility_id = app_facility_id());
