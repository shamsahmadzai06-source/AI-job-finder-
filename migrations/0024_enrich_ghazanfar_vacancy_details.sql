-- Enrich the two Ghazanfar Bank vacancies with details published on their official notices.
UPDATE jobs
SET salary = 'As per organisation salary range',
    location_details = 'Kabul, Afghanistan',
    location_type = 'On-site',
    openings = 1,
    responsibilities = 'Review IT investments, vendors and digital banking projects against the bank’s strategy. Assess cybersecurity controls, service reliability and disaster recovery. Follow up on recurring incidents and audit findings. Present an initial assessment within 90 days and report to the Board at least quarterly.',
    qualifications = 'At least 12 years in IT, including five years in senior IT leadership and five in banking or regulated financial services. A bachelor degree in IT, computer science, cybersecurity, software engineering or a related discipline. A relevant master degree is strongly preferred. At least one recognized certification in IT governance, audit, security or technology risk. Experience overseeing critical banking systems is required.',
    apply_instructions = 'Email your updated CV or résumé to sr.recruitment-officer@ghazanfarbank.com. Include the position title and vacancy number GB/EAD/80 in the subject line.',
    apply_email = 'sr.recruitment-officer@ghazanfarbank.com'
WHERE id = 106 AND org_id = 16
  AND title = 'Board of Supervisors Member (Information Technology Expert)'
  AND source_url = 'https://www.ghazanfarbank.com/careers/board-of-supervisors-it-expert/';

UPDATE jobs
SET category = 'Finance / Banking',
    province = 'Kabul',
    employment_type = 'Full-time',
    education = 'A bachelor degree in accounting, finance or economics. CPA, ACCA or CFA certification is highly preferred.',
    experience = 'Two to three years of experience in financial reporting or a related role. Banking or financial sector experience is an asset.',
    skills = 'International Financial Reporting Standards (IFRS), regulatory reporting, accounting software, Excel, financial analysis, modelling and forecasting',
    salary = 'As per organisation salary range',
    location_details = 'Kabul, Afghanistan',
    location_type = 'On-site',
    openings = 1,
    contract_duration = 'Permanent',
    responsibilities = 'Review daily management reports and prepare monthly performance and liquidity reports. Support budgeting and forecasting. Coordinate the month-end close, check accruals and prepayments, and authorize transactions. Prepare monthly and quarterly regulatory returns, including ITRS and BOIP reports. Help the Deputy CFO respond to regulatory queries and work with external auditors on quarterly reviews and the annual audit.',
    qualifications = 'A bachelor degree in accounting, finance or economics. CPA, ACCA or CFA certification is highly preferred. Two to three years of experience in financial reporting or a related role. Banking or financial sector experience is an asset. In-depth knowledge of International Financial Reporting Standards (IFRS) and regulatory reporting requirements. Advanced skills in accounting software and Excel, including financial analysis, modelling and forecasting. Applicants should be able to identify discrepancies and explain financial results clearly.',
    apply_instructions = 'Email your updated CV or résumé to sr.recruitment-officer@ghazanfarbank.com. Include the position title and vacancy number GP/EAD/81 in the subject line.',
    apply_email = 'sr.recruitment-officer@ghazanfarbank.com'
WHERE id = 161 AND org_id = 16
  AND title = 'Senior Financial Reporting Officer'
  AND source_url = 'https://www.ghazanfarbank.com/careers/senior-financial-reporting-officer/';
