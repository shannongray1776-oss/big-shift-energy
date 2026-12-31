-- Client-generated ids are unique per building, not globally.
ALTER TABLE assignments DROP CONSTRAINT assignments_pkey;
ALTER TABLE assignments ADD PRIMARY KEY (facility_id, id);

ALTER TABLE call_offs DROP CONSTRAINT call_offs_pkey;
ALTER TABLE call_offs ADD PRIMARY KEY (facility_id, id);

ALTER TABLE extra_hours DROP CONSTRAINT extra_hours_pkey;
ALTER TABLE extra_hours ADD PRIMARY KEY (facility_id, id);

ALTER TABLE chat_messages DROP CONSTRAINT chat_messages_pkey;
ALTER TABLE chat_messages ADD PRIMARY KEY (facility_id, id);

ALTER TABLE announcements DROP CONSTRAINT announcements_pkey;
ALTER TABLE announcements ADD PRIMARY KEY (facility_id, id);

ALTER TABLE pto_requests DROP CONSTRAINT pto_requests_pkey;
ALTER TABLE pto_requests ADD PRIMARY KEY (facility_id, id);

ALTER TABLE shift_requests DROP CONSTRAINT shift_requests_pkey;
ALTER TABLE shift_requests ADD PRIMARY KEY (facility_id, id);

ALTER TABLE urgent_needs DROP CONSTRAINT urgent_needs_pkey;
ALTER TABLE urgent_needs ADD PRIMARY KEY (facility_id, id);

ALTER TABLE agency_posts DROP CONSTRAINT agency_posts_pkey;
ALTER TABLE agency_posts ADD PRIMARY KEY (facility_id, id);

ALTER TABLE agency_sync_log DROP CONSTRAINT agency_sync_log_pkey;
ALTER TABLE agency_sync_log ADD PRIMARY KEY (facility_id, id);
