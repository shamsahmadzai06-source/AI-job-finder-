-- Run AFTER schema.sql. Safe/additive: no existing table is dropped or reset.
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, name TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_fail (email TEXT, ts TEXT);
CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id), data TEXT NOT NULL, updated_at TEXT);
CREATE TABLE IF NOT EXISTS saved_jobs (user_id INTEGER NOT NULL REFERENCES users(id), job_id INTEGER NOT NULL REFERENCES jobs(id), saved_at TEXT, PRIMARY KEY(user_id, job_id));
CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), job_id INTEGER NOT NULL REFERENCES jobs(id),
  status TEXT DEFAULT 'applied', notes TEXT, created_at TEXT, updated_at TEXT, UNIQUE(user_id, job_id));
ALTER TABLE scan_logs ADD COLUMN new_count INTEGER DEFAULT 0;
ALTER TABLE scan_logs ADD COLUMN updated_count INTEGER DEFAULT 0;
ALTER TABLE scan_logs ADD COLUMN expired_count INTEGER DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_apps_user ON applications(user_id);
