-- This record is a generic ministry page heading, not a named vacancy.
UPDATE jobs
SET status = 'rejected',
    last_verified_at = '2026-12-12T09:55:00.000Z'
WHERE id = 122
  AND org_id = 20
  AND source = 'scan'
  AND lower(trim(title)) LIKE 'vacancy |%';
