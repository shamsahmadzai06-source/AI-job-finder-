-- DEMO DATA ONLY (fictional organizations, example.org domains). Remove with: DELETE FROM jobs WHERE is_demo=1; DELETE FROM organizations WHERE is_demo=1;
INSERT INTO organizations (id,name,category,website,description,hq,is_demo) VALUES
(1,'Demo Relief Foundation','International NGO','https://example.org','Fictional demo organization.','Kabul',1),
(2,'Demo Afghan Bank','Bank','https://example.org','Fictional demo bank.','Kabul',1),
(3,'Demo Ministry of Education','Government Ministry','https://example.org','Fictional demo ministry.','Kabul',1),
(4,'Demo Tech Solutions','Technology Company','https://example.org','Fictional demo tech company.','Herat',1),
(5,'Demo University','University','https://example.org','Fictional demo university.','Balkh',1);
INSERT INTO jobs (org_id,title,category,province,employment_type,education,experience,languages,skills,salary,published_at,deadline,description,apply_url,source_url,status,is_demo,fingerprint) VALUES
(1,'Program Officer','NGO / Development','Kabul','Full-time','Bachelor','3 years','Dari, Pashto, English','Project management, reporting',NULL,'2026-12-01','2027-01-15','Demo vacancy for testing the interface.','https://example.org/apply','https://example.org/jobs/1','open',1,'demo-1'),
(1,'Logistics Assistant','Logistics','Herat','Full-time','High school','1 year','Dari, English','Excel, procurement',NULL,'2026-11-28','2026-12-10','Demo vacancy closing soon.','https://example.org/apply','https://example.org/jobs/2','open',1,'demo-2'),
(2,'Branch Teller','Banking','Mazar-i-Sharif','Full-time','Bachelor','2 years','Dari, Pashto','Customer service, cash handling','Not Specified','2026-12-03','2027-01-05','Demo vacancy.','https://example.org/apply','https://example.org/jobs/3','open',1,'demo-3'),
(3,'Curriculum Specialist','Education','Kabul','Full-time','Master','5 years','Pashto, Dari','Curriculum design',NULL,'2026-10-15','2026-11-01','Demo expired vacancy.','https://example.org/apply','https://example.org/jobs/4','open',1,'demo-4'),
(4,'Junior Web Developer','Technology','Herat','Full-time','Bachelor','1 year','English','JavaScript, SQL',NULL,'2026-12-05','2027-02-01','Demo vacancy.','https://example.org/apply','https://example.org/jobs/5','open',1,'demo-5'),
(5,'Lecturer, Computer Science','Education','Balkh','Part-time','Master','2 years','Dari, English','Teaching, research',NULL,'2026-12-02','2027-01-20','Demo vacancy.','https://example.org/apply','https://example.org/jobs/6','open',1,'demo-6');
