-- Run AFTER migrations_002.sql, ONCE. Additive only.
ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'seeker';
CREATE TABLE IF NOT EXISTS employer_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), org_id INTEGER NOT NULL REFERENCES organizations(id),
  contact_email TEXT, phone TEXT, message TEXT, email_domain_match INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending', admin_note TEXT, created_at TEXT, reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS employer_members (user_id INTEGER NOT NULL REFERENCES users(id), org_id INTEGER NOT NULL REFERENCES organizations(id), PRIMARY KEY(user_id, org_id));
ALTER TABLE jobs ADD COLUMN posted_by INTEGER;
ALTER TABLE jobs ADD COLUMN source TEXT DEFAULT 'scan';
ALTER TABLE jobs ADD COLUMN responsibilities TEXT;
ALTER TABLE jobs ADD COLUMN qualifications TEXT;
ALTER TABLE jobs ADD COLUMN apply_instructions TEXT;
ALTER TABLE jobs ADD COLUMN apply_email TEXT;
ALTER TABLE jobs ADD COLUMN district TEXT;
ALTER TABLE jobs ADD COLUMN created_at TEXT;
CREATE INDEX IF NOT EXISTS idx_claims_status ON employer_claims(status);
CREATE INDEX IF NOT EXISTS idx_jobs_posted ON jobs(posted_by);
