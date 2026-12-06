CREATE TABLE IF NOT EXISTS organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT,
  website TEXT,
  careers_url TEXT,
  logo_url TEXT,
  logo_status TEXT DEFAULT 'placeholder',          -- verified | favicon | placeholder | needs_verification
  verification_status TEXT DEFAULT 'unverified',   -- unverified | verified | inaccessible
  description TEXT,
  hq TEXT,
  is_demo INTEGER DEFAULT 0,
  last_scan_at TEXT
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id INTEGER NOT NULL REFERENCES organizations(id),
  title TEXT NOT NULL,
  category TEXT, province TEXT, employment_type TEXT,
  education TEXT, experience TEXT, languages TEXT, skills TEXT, salary TEXT,
  published_at TEXT, deadline TEXT,
  description TEXT, apply_url TEXT, source_url TEXT,
  status TEXT DEFAULT 'under_verification',
  last_verified_at TEXT,
  is_demo INTEGER DEFAULT 0,
  fingerprint TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS scan_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id INTEGER, started_at TEXT, result TEXT, found INTEGER DEFAULT 0, message TEXT
);
CREATE INDEX IF NOT EXISTS idx_jobs_org ON jobs(org_id);
CREATE INDEX IF NOT EXISTS idx_jobs_deadline ON jobs(deadline);
