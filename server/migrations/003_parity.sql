-- Per-building HP-parity extras. Census remains counts only.

ALTER TABLE facilities ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE facilities ADD COLUMN IF NOT EXISTS utility_notes text NOT NULL DEFAULT '';
ALTER TABLE facilities ADD COLUMN IF NOT EXISTS rotation_week1_sunday date NOT NULL DEFAULT '2026-12-27';

ALTER TABLE call_offs ADD COLUMN IF NOT EXISTS reason text;
ALTER TABLE call_offs ADD COLUMN IF NOT EXISTS hr_note text;
ALTER TABLE call_offs ADD COLUMN IF NOT EXISTS agency_name text;

ALTER TABLE staff ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS position text;

ALTER TABLE pto_requests ADD COLUMN IF NOT EXISTS decision_note text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS facility_workspace (
  facility_id uuid PRIMARY KEY REFERENCES facilities(id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE facility_workspace ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_workspace FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON facility_workspace;
CREATE POLICY tenant_isolation ON facility_workspace
  USING (app_bypass_rls() OR facility_id = app_facility_id())
  WITH CHECK (app_bypass_rls() OR facility_id = app_facility_id());
