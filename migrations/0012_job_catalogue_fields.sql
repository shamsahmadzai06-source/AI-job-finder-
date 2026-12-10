ALTER TABLE jobs ADD COLUMN location_details TEXT;
ALTER TABLE jobs ADD COLUMN location_type TEXT DEFAULT 'On-site';
ALTER TABLE jobs ADD COLUMN openings INTEGER;
ALTER TABLE jobs ADD COLUMN work_hours TEXT;
ALTER TABLE jobs ADD COLUMN contract_duration TEXT;
ALTER TABLE jobs ADD COLUMN salary_currency TEXT;
ALTER TABLE jobs ADD COLUMN salary_period TEXT;
ALTER TABLE jobs ADD COLUMN benefits TEXT;
