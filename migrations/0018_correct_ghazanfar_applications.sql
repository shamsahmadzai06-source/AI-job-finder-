-- Correct known Ghazanfar Bank vacancies using the employer's published email-application instructions.
-- Keep the two canonical vacancy records and remove two malformed duplicates created from cross-card parsing.
UPDATE jobs
SET apply_url = 'mailto:sr.recruitment-officer@ghazanfarbank.com',
    apply_email = 'sr.recruitment-officer@ghazanfarbank.com',
    apply_instructions = 'Email your updated CV or résumé to sr.recruitment-officer@ghazanfarbank.com. Include the position title and vacancy number in the subject line.'
WHERE org_id = 16
  AND source = 'scan'
  AND (
    (id = 106 AND title = 'Board of Supervisors Member (Information Technology Expert)'
      AND source_url = 'https://www.ghazanfarbank.com/careers/board-of-supervisors-it-expert/')
    OR
    (id = 107 AND title = 'Chief Financial Officer'
      AND source_url = 'https://ghazanfarbank.com/careers/chief-financial-officer/')
  );

DELETE FROM jobs
WHERE org_id = 16
  AND source = 'scan'
  AND (
    (id = 137 AND title = 'Board of Supervisors Member (Information Technology Expert)'
      AND source_url = 'https://www.ghazanfarbank.com/careers/chief-financial-officer/')
    OR
    (id = 138 AND title = 'Chief Financial Officer'
      AND source_url = 'https://ghazanfarbank.com/careers/chief-financial-officer/')
  );
