-- Bootstrap vacancies confirmed on the employers' own live career pages on 2026-12-10.
-- Publication dates are intentionally NULL because the official pages do not state them.
-- All entries remain under verification until the organization/source review is completed.

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Board of Supervisors Member (Information Technology Expert)','Banking / IT Governance','Kabul','Full-time',
'Bachelor degree in IT, computer science, cybersecurity, software engineering or related field; relevant master degree preferred',
'At least 12 years in IT, including 5 years in senior IT leadership and 5 years in banking or regulated financial services',
'Not specified','IT governance, cybersecurity, technology risk, core banking systems, disaster recovery',
'As per organisation salary range',NULL,'2026-12-28',
'Ghazanfar Bank is accepting applications for a Board of Supervisors Member (Information Technology Expert), vacancy GB/EAD/80. The role provides independent oversight of technology strategy, cybersecurity, core banking services, IT investments, vendors, service reliability and disaster recovery. Kabul. One position. Applications close 28 December 2026.',
'https://www.ghazanfarbank.com/careers/board-of-supervisors-it-expert/',
'https://www.ghazanfarbank.com/careers/board-of-supervisors-it-expert/',
'under_verification','2026-12-10T13:56:00.000Z',0,
CAST(id AS TEXT)||'|Board of Supervisors Member (Information Technology Expert)|https://www.ghazanfarbank.com/careers/board-of-supervisors-it-expert/','scan'
FROM organizations WHERE name='Ghazanfar Bank' AND is_demo=0;

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Chief Financial Officer','Finance / Banking / Fintech','Kabul','Full-time',
'Bachelor degree in finance, accounting, economics or related field; master degree preferred; professional accounting qualification strongly preferred',
'9–10 years (vacancy overview); detailed requirements state at least 10 years in financial management, including 5 years in senior finance leadership',
'Not specified','Financial planning, budgeting, treasury, settlement, financial reporting, audit, regulatory compliance, risk management',
'Company scale',NULL,'2026-12-28',
'Ghazanfar Pay is accepting applications for a Chief Financial Officer, vacancy GP/EAD/81. The role leads financial planning, pricing and budgeting for digital wallets, agents and merchant services, and oversees treasury, settlement, reporting, audits, regulatory compliance, risk and internal controls. Kabul. One position. Applications close 28 December 2026.',
'https://ghazanfarbank.com/careers/chief-financial-officer/',
'https://ghazanfarbank.com/careers/chief-financial-officer/',
'under_verification','2026-12-10T13:56:00.000Z',0,
CAST(id AS TEXT)||'|Chief Financial Officer|https://ghazanfarbank.com/careers/chief-financial-officer/','scan'
FROM organizations WHERE name='Ghazanfar Bank' AND is_demo=0;

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Female Cabin Crew','Aviation / Cabin Crew','Kabul','Full-time',
'Minimum Grade 12 certificate or higher',
'Previous hospitality, customer service or healthcare experience is an advantage',
'Fluent spoken and written English, Dari and Pashto',
'Cabin crew service, passenger care, communication, aviation safety, medical fitness',
NULL,NULL,NULL,
'Kam Air is advertising a Female Cabin Crew position to support comfort and care for female passengers. The official vacancy page lists a minimum Grade 12 education, fluency in English, Dari and Pashto, and aviation medical fitness requirements. Previous hospitality, customer service or nursing experience is an advantage. The official page does not specify a publication date or application deadline.',
'https://www.kamair.com/careers-details/female-cabin-crew/',
'https://www.kamair.com/careers-details/female-cabin-crew/',
'under_verification','2026-12-10T13:56:00.000Z',0,
CAST(id AS TEXT)||'|Female Cabin Crew|https://www.kamair.com/careers-details/female-cabin-crew/','scan'
FROM organizations WHERE name='Kam Air' AND is_demo=0;
