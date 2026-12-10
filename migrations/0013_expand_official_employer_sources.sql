-- Expand the registry with employer-owned and government/UN vacancy pages.
-- Each source is hosted on the organization's official domain; records remain unverified
-- until an administrator confirms the organization and the scanner confirms each vacancy.

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Ghazanfar Bank','Banking','https://www.ghazanfarbank.com/','https://www.ghazanfarbank.com/careers/','unverified','Official careers page; individual vacancy details and closing dates are published by the bank.','Kabul, Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.ghazanfarbank.com/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'United Nations Development Programme (UNDP) Afghanistan','United Nations / Development','https://www.undp.org/afghanistan','https://www.undp.org/afghanistan/jobs','unverified','Official UNDP Afghanistan jobs page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.undp.org/afghanistan' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'United Nations in Afghanistan','United Nations','https://afghanistan.un.org/','https://afghanistan.un.org/en/jobs','unverified','Official United Nations country-team jobs listing.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://afghanistan.un.org/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'United Nations Assistance Mission in Afghanistan (UNAMA)','United Nations / Mission','https://unama.unmissions.org/','https://unama.unmissions.org/en/unama-jobs','unverified','Official UNAMA job opportunities page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://unama.unmissions.org/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Ministry of Education of Afghanistan','Government','https://www.moe.gov.af/','https://www.moe.gov.af/vacancies','unverified','Official ministry vacancies listing.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.moe.gov.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Ministry of Interior Affairs of Afghanistan','Government','https://www.moi.gov.af/','https://www.moi.gov.af/vacancies','unverified','Official ministry vacancies listing.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.moi.gov.af/' AND is_demo=0);

INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'Development and Ability Organization (DAO)','NGO','https://www.daoafghanistan.org/','https://www.daoafghanistan.org/career.html','unverified','Official organization careers and vacancies page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.daoafghanistan.org/' AND is_demo=0);
