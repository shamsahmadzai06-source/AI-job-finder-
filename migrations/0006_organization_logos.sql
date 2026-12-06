-- Add official organization websites and immediate favicon fallbacks.
-- Full official logos are discovered and upgraded by the scheduled logo scanner.
UPDATE organizations SET
 website='https://mhco-af.org/',
 logo_url='https://www.google.com/s2/favicons?domain=mhco-af.org&sz=128',
 logo_status='favicon'
WHERE name='Maihan Humanitarian Convergence Organization (MHCO)' AND is_demo=0;

UPDATE organizations SET
 website='https://www.ohw.org.af/en',
 logo_url='https://www.google.com/s2/favicons?domain=ohw.org.af&sz=128',
 logo_status='favicon'
WHERE name='Organization of Human Welfare (OHW)' AND is_demo=0;

UPDATE organizations SET
 website='https://the.akdn/en/who-we-are/akdn-agencies/aga-khan-foundation',
 logo_url='https://www.google.com/s2/favicons?domain=akdn.org&sz=128',
 logo_status='favicon'
WHERE name='Aga Khan Foundation' AND is_demo=0;

UPDATE organizations SET
 website='https://www.intersos.org/en/',
 logo_url='https://www.google.com/s2/favicons?domain=intersos.org&sz=128',
 logo_status='favicon'
WHERE name='INTERSOS' AND is_demo=0;

UPDATE organizations SET
 website='https://www.actionagainsthunger.org/',
 logo_url='https://www.google.com/s2/favicons?domain=actionagainsthunger.org&sz=128',
 logo_status='favicon'
WHERE name='Action Against Hunger' AND is_demo=0;
