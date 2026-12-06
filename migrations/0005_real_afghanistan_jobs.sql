-- Replace fictional demo records with current vacancies verified on ACBAR on 2026-12-06.
DELETE FROM jobs WHERE is_demo=1;
DELETE FROM organizations WHERE is_demo=1;

INSERT INTO organizations (name,category,verification_status,description,hq,is_demo) VALUES
('Maihan Humanitarian Convergence Organization (MHCO)','NGO','unverified',NULL,'Afghanistan',0),
('Organization of Human Welfare (OHW)','NGO','unverified',NULL,'Afghanistan',0),
('Aga Khan Foundation','NGO / Development','unverified',NULL,'Afghanistan',0),
('INTERSOS','International NGO','unverified',NULL,'Afghanistan',0),
('Action Against Hunger','International NGO','unverified',NULL,'Afghanistan',0);

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Internal Control Officer','Finance','Nangarhar','Full-time',
'Bachelor degree in Accounting, Finance, Business Administration, Economics or related field',
'3–5 years relevant experience','Dari, Pashto; English an advantage',
'Internal controls, compliance, audit, finance, risk management, MS Office',
'As per MHCO salary scale','2026-12-06','2026-12-20',
'Monitor organizational activities and internal controls; review financial, administrative, procurement, HR and programme activities; identify risks and prepare reports. Vacancy No. 1095/MHCO/2026.',
'https://forms.gle/2t82f2x3r2cwA5Xw9',NULL,
'https://www.acbar.org/en/jobs/details/147277/internal-control-officer','open','2026-12-06T00:00:00.000Z',0,'acbar-147277','acbar'
FROM organizations WHERE name='Maihan Humanitarian Convergence Organization (MHCO)';

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Social Safeguarding Officer','Engineering / Safeguarding','Helmand','Full-time',
'Bachelor degree in Civil Engineering or related field',
'At least 3 years relevant experience','Dari, Pashto; English an advantage',
'Social safeguards, community engagement, risk assessment, grievance mechanisms, MS Office',
'As per OHW salary scale','2026-12-06','2026-12-12',
'Support social safeguards for engineering and infrastructure projects, assess social risks, engage communities and monitor compliance. Vacancy No. 704.',
NULL,'Vacancies@ohw.org.af',
'https://www.acbar.org/en/jobs/details/147276/social-safeguarding-officer','open','2026-12-06T00:00:00.000Z',0,'acbar-147276','acbar'
FROM organizations WHERE name='Organization of Human Welfare (OHW)';

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Project Officer – Internal Audit (PCIO)','Finance / Audit','Ghazni','Full-time',
'Bachelor degree in Economics or Business Administration',
'4 years relevant experience','Not specified',
'Internal audit, risk assessment, financial management, procurement, compliance, MS Office',
'Grade D, Step 1–3','2026-12-06','2026-12-12',
'Support donor-mandated audits for the Community-led Disaster Risk Management project, conduct audit tasks and field reviews, and prepare audit findings. Vacancy No. NR/KBL/12/26/106.',
NULL,'Jobs.Afghanistan@akdn.org',
'https://www.acbar.org/en/jobs/details/147275/project-officer-internal-audit-pcio','open','2026-12-06T00:00:00.000Z',0,'acbar-147275','acbar'
FROM organizations WHERE name='Aga Khan Foundation';

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Deputy Protection Coordinator (Roster)','Programme / Protection','Kabul','Full-time',
'BA in Social Science, Psychology, Social Work, Human Rights, International Humanitarian Law or related field',
'6 years relevant protection experience; 2 years with a Master degree','English proficiency required',
'Protection programming, staff supervision, field monitoring, training, programme coordination',
'As per INTERSOS salary scale','2026-12-06','2026-12-19',
'Support the Protection Coordinator in supervising and implementing protection programme activities, provide technical guidance, conduct monitoring and coordinate protection services. Vacancy No. 240-2026.',
'https://forms.gle/YCss3CvXhZSFS5AK7',NULL,
'https://www.acbar.org/en/jobs/details/147274/deputy-protection-coordinator-roster','open','2026-12-06T00:00:00.000Z',0,'acbar-147274','acbar'
FROM organizations WHERE name='INTERSOS';

INSERT OR IGNORE INTO jobs
(org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,apply_email,source_url,status,last_verified_at,is_demo,fingerprint,source)
SELECT id,'Head of Human Resources Department','Human Resources','Kabul','Full-time',
'Bachelor degree in HR, Social Science, Management, Organizational Development or related field',
'At least 5 years relevant experience, particularly with INGOs','Dari, Pashto and English',
'HR strategy, workforce planning, payroll, recruitment, performance management, leadership',
'As per ACF salary scale','2026-12-06','2026-12-19',
'Lead and strengthen country-office human resources strategy, HR administration, payroll, recruitment, staff development and HR team management. Vacancy No. ACF/AFG-2026-103.',
NULL,'vacancies@af-actionagainsthunger.org',
'https://www.acbar.org/en/jobs/details/147264/head-of-human-resources-department','open','2026-12-06T00:00:00.000Z',0,'acbar-147264','acbar'
FROM organizations WHERE name='Action Against Hunger';
