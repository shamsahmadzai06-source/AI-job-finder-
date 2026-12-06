-- Use the ministry's dedicated vacancy listing, not its generic homepage.
UPDATE organizations
SET careers_url = 'https://www.moec.gov.af/ps-AF/Vacancy-card',
    description = 'Official Ministry of Economy vacancy listing (Pashto); scan this dedicated vacancies page.'
WHERE id = 15 AND name = 'Ministry of Economy of Afghanistan';
