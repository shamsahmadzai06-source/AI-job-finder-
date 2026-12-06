-- Remove false vacancy records created from employer career-page headings.
DELETE FROM jobs
WHERE lower(trim(title)) IN (SELECT lower(trim(name)) FROM organizations)
   OR lower(title) LIKE '%careers & vacancies%'
   OR lower(title) LIKE '%careers and vacancies%'
   OR lower(title) LIKE '%careers & job announcements%'
   OR lower(title) LIKE '%job announcements%'
   OR lower(title) LIKE '%available jobs%'
   OR lower(title) LIKE '%vacancies page%';

-- Release old initial-scan queue markers so the scheduled scanner can retry.
UPDATE organizations
SET last_scan_at = NULL
WHERE last_scan_at LIKE 'queued:%';
