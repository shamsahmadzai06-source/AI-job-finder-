-- Restore the canonical Ghazanfar Pay CFO vacancy removed by the earlier duplicate cleanup.
-- The official vacancy page identifies it as GP/EAD/81 and gives 28 Dec 2026 as its closing date.
INSERT INTO jobs (
  org_id,title,category,province,employment_type,education,experience,languages,skills,salary,
  published_at,deadline,description,apply_url,source_url,status,last_verified_at,is_demo,fingerprint,
  responsibilities,qualifications,apply_instructions,apply_email,location_details,location_type,openings,
  contract_duration,source,created_at
)
SELECT
  16,
  'Chief Financial Officer',
  'Finance / Banking / Fintech',
  'Kabul',
  'Full-time',
  'Bachelor degree in finance, accounting, economics or related field; master degree preferred; professional accounting qualification strongly preferred',
  '9–10 years (vacancy overview); detailed requirements state at least 10 years in financial management, including 5 years in senior finance leadership',
  'Not specified',
  'Financial planning, budgeting, treasury, settlement, financial reporting, audit, regulatory compliance, risk management',
  'Company scale',
  NULL,
  '2026-12-28',
  'Ghazanfar Pay is accepting applications for a Chief Financial Officer, vacancy GP/EAD/81. The role leads financial planning, pricing and budgeting for digital wallets, agents and merchant services, and oversees treasury, settlement, reporting, audits, regulatory compliance, risk and internal controls. Kabul. One position. Applications close 28 December 2026.',
  'mailto:sr.recruitment-officer@ghazanfarbank.com',
  'https://ghazanfarbank.com/careers/chief-financial-officer/',
  'under_verification',
  '2026-12-12T11:14:00.000Z',
  0,
  '16|Chief Financial Officer|https://ghazanfarbank.com/careers/chief-financial-officer/',
  'Lead financial planning, pricing and budgeting for digital wallets, agents and merchant services. Oversee treasury, settlement, financial reporting, audits and regulatory compliance. Manage financial risks and internal controls, develop the finance team and advise the CEO and Board.',
  'At least 10 years in financial management, including 5 years in senior finance leadership in banking, electronic money, fintech or telecom mobile money. A bachelor degree in finance, accounting, economics or a related field. A master degree is preferred and a professional accounting qualification is strongly preferred. Experience managing finances at a licensed electronic money or digital finance institution, with knowledge of financial reporting standards, treasury and internal controls.',
  'Email your updated CV or résumé to sr.recruitment-officer@ghazanfarbank.com. Include the position title and vacancy number GP/EAD/81 in the subject line.',
  'sr.recruitment-officer@ghazanfarbank.com',
  'Kabul, Afghanistan',
  'On-site',
  1,
  'Permanent',
  'scan',
  '2026-12-12T11:14:00.000Z'
WHERE NOT EXISTS (
  SELECT 1 FROM jobs
  WHERE org_id=16
    AND lower(title)='chief financial officer'
    AND lower(source_url)='https://ghazanfarbank.com/careers/chief-financial-officer/'
);
