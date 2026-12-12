-- Remove the remaining Ghazanfar CFO duplicate whose URL uses the www hostname variant.
DELETE FROM jobs
WHERE id = 138
  AND org_id = 16
  AND source = 'scan'
  AND title = 'Chief Financial Officer'
  AND lower(source_url) LIKE '%/careers/chief-financial-officer/%';
