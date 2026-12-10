-- UNHCR Afghanistan links directly to its employer-authorized Workday recruitment portal.
-- The scanner allows this external host only because the official UNHCR page links to it.
INSERT INTO organizations (name,category,website,careers_url,verification_status,description,hq,is_demo)
SELECT 'United Nations High Commissioner for Refugees (UNHCR) Afghanistan','United Nations / Humanitarian','https://www.unhcr.org/af/','https://unhcr.wd3.myworkdayjobs.com/External?q=Afghanistan','unverified','Official UNHCR Afghanistan recruitment portal linked from UNHCR Afghanistan Work with Us page.','Afghanistan',0
WHERE NOT EXISTS (SELECT 1 FROM organizations WHERE website='https://www.unhcr.org/af/' AND is_demo=0);
