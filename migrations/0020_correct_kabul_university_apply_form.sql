-- Use the actual Apply form linked by the official Kabul University vacancy notice,
-- not the generic university contact email found in the page header/footer.
UPDATE jobs
SET title = 'Kabul University Academic Vacancy Announcement',
    apply_url = 'https://ku.edu.af/en/form/vacancy?source_entity_type=node&source_entity_id=3386',
    apply_email = NULL,
    apply_instructions = 'Complete the official Kabul University online vacancy application form.',
    last_verified_at = '2026-12-12T09:50:00.000Z'
WHERE id = 128
  AND org_id = 26
  AND source = 'scan'
  AND source_url = 'https://ku.edu.af/en/kabul-university-academic-vacancy-announcement-1';
