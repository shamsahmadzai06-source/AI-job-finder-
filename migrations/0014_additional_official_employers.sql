-- Additional verified employer-owned vacancy pages in banking, aviation,
-- telecommunications, higher education and public health.
-- New employers are intentionally unverified until reviewed by an administrator.

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Azizi Bank','Banking','https://azizibank.af/','https://azizibank.af/careers','unverified','Official Azizi Bank careers and current openings page.','Kabul, Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://azizibank.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Kam Air','Aviation','https://www.kamair.com/','https://www.kamair.com/careers/','unverified','Official Kam Air careers page and vacancy details.','Kabul, Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.kamair.com/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Ministry of Public Health of Afghanistan','Government / Public Health','https://www.moph.gov.af/en/','https://www.moph.gov.af/en/vacancies-0','unverified','Official Ministry of Public Health vacancies page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.moph.gov.af/en/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Kabul University','Higher Education','https://ku.edu.af/','https://ku.edu.af/en/vacancies','unverified','Official Kabul University vacancies and academic recruitment page.','Kabul, Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://ku.edu.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Afghan Telecom','Telecommunications','https://www.afghantelecom.af/','https://www.afghantelecom.af/en/opportunities/jobs','unverified','Official Afghan Telecom job opportunities page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.afghantelecom.af/' AND is_demo=0);
