-- Remove the duplicate CFO record created from the www/non-www variant of the same official page.
DELETE FROM jobs
WHERE org_id = 16
  AND source = 'scan'
  AND lower(title) = 'chief financial officer'
  AND lower(replace(source_url, 'https://www.', 'https://')) = 'https://ghazanfarbank.com/careers/chief-financial-officer/';
