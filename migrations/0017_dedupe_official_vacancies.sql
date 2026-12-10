-- Remove duplicate vacancy cards that were discovered once from a detail page
-- and again from the employer's listing page. Keep employer-submitted records first,
-- then prefer a vacancy detail URL over a generic jobs/listing URL.
DELETE FROM jobs
WHERE id IN (
  SELECT id FROM (
    SELECT id,
      ROW_NUMBER() OVER (
        PARTITION BY org_id, lower(trim(title)),
          COALESCE(published_at,''), COALESCE(deadline,''), COALESCE(province,'')
        ORDER BY
          CASE WHEN source='employer' THEN 0 ELSE 1 END,
          CASE WHEN source_url IS NULL OR lower(source_url) LIKE '%/jobs%' OR lower(source_url) LIKE '%/careers%' THEN 1 ELSE 0 END,
          id
      ) AS duplicate_rank
    FROM jobs
    WHERE is_demo=0
  )
  WHERE duplicate_rank > 1
);
