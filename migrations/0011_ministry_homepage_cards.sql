-- The Ministry's live vacancy cards are embedded on its homepage.
-- Its dedicated /Vacancy-card index currently returns an empty list.
UPDATE organizations
SET careers_url = 'https://www.moec.gov.af/en',
    description = 'Official Ministry homepage; vacancy cards are parsed individually and each official detail link is retained.'
WHERE id = 15 AND name = 'Ministry of Economy of Afghanistan';
