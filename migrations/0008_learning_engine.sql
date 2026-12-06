-- Learning and continuous-improvement foundation.
CREATE TABLE IF NOT EXISTS learning_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  area TEXT,
  source TEXT NOT NULL DEFAULT 'system',
  actor_id INTEGER,
  summary TEXT NOT NULL,
  details TEXT,
  outcome TEXT DEFAULT 'observed',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_learning_events_created ON learning_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_events_area ON learning_events(area, created_at DESC);
CREATE TABLE IF NOT EXISTS learning_insights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area TEXT NOT NULL,
  insight TEXT NOT NULL,
  evidence_count INTEGER NOT NULL DEFAULT 1,
  confidence REAL NOT NULL DEFAULT 0.5,
  status TEXT NOT NULL DEFAULT 'suggested',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(area, insight)
);
CREATE TABLE IF NOT EXISTS improvement_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  page TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON improvement_feedback(created_at DESC);
