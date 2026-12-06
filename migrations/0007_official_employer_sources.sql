-- Only employer-owned vacancy sources are eligible for scanning.
-- Remove legacy listings imported from third-party aggregators.
DELETE FROM jobs WHERE source='acbar' OR source_url LIKE '%acbar.org%';

-- Register a starter set of employer/government-owned vacancy pages.
-- These organizations remain unverified; discovered listings are held for admin review.
INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Organization for Sustainable Development of Afghanistan (OFSDA)','NGO','https://ofsda.ngo/','https://ofsda.ngo/jobs.html','unverified','Official careers and job announcements page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://ofsda.ngo/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Rural Rehabilitation Association for Afghanistan (RRAA)','NGO','https://www.rraa.org.af/','https://www.rraa.org.af/careers','unverified','Official careers page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.rraa.org.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Coordination of Afghan Relief (COAR)','NGO','https://www.coar.org.af/','https://www.coar.org.af/jobs','unverified','Official jobs page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.coar.org.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Afghan Women Educational Organization (AWEDO)','NGO','https://awedo.org/','https://awedo.org/jobs','unverified','Official jobs page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://awedo.org/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Ministry of Economy of Afghanistan','Government','https://moec.gov.af/en','https://moec.gov.af/en','unverified','Official ministry website with vacancy announcements.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://moec.gov.af/en' AND is_demo=0);
