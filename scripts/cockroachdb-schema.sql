-- Dayslip CockroachDB Cloud Schema (cluster: live-deer, v26.2.11)
-- Compatible with PostgreSQL wire protocol & CockroachDB Serverless / Standard.
-- All tables are also created automatically by src/lib/db.ts on first connection.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  goals TEXT NOT NULL DEFAULT '',
  slip_title TEXT NOT NULL DEFAULT 'THE DAILY ISSUE',
  sound_enabled INT4 NOT NULL DEFAULT 1,
  handwriting_font TEXT NOT NULL DEFAULT 'amatic_pompiere',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grids (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'sparkles',
  year INT4 NOT NULL,
  shape TEXT NOT NULL DEFAULT 'square',
  measurement_type TEXT NOT NULL DEFAULT 'completion',
  unit TEXT NOT NULL DEFAULT '',
  daily_target DOUBLE PRECISION,
  reminder_time TEXT NOT NULL DEFAULT '',
  is_active INT4 NOT NULL DEFAULT 1,
  is_public INT4 NOT NULL DEFAULT 0,
  share_slug TEXT UNIQUE NOT NULL,
  sort_order INT4 NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grid_legend (
  id TEXT PRIMARY KEY,
  grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  color TEXT NOT NULL,
  sort_order INT4 NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS grid_entries (
  grid_id TEXT NOT NULL REFERENCES grids(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  legend_id TEXT NOT NULL REFERENCES grid_legend(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  value DOUBLE PRECISION,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (grid_id, date)
);

CREATE TABLE IF NOT EXISTS slips (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  number INT4 NOT NULL,
  weather TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  book TEXT NOT NULL,
  author TEXT NOT NULL,
  for_text TEXT NOT NULL,
  prompt TEXT NOT NULL,
  journal_answer TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, date)
);

CREATE TABLE IF NOT EXISTS widgets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  period TEXT NOT NULL DEFAULT 'week',
  grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
  theme TEXT NOT NULL DEFAULT 'library_card',
  size TEXT NOT NULL DEFAULT 'md',
  token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  target_value DOUBLE PRECISION NOT NULL,
  unit TEXT NOT NULL DEFAULT 'days',
  mode TEXT NOT NULL DEFAULT 'days',
  grid_id TEXT REFERENCES grids(id) ON DELETE SET NULL,
  is_public INT4 NOT NULL DEFAULT 0,
  share_slug TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS desktop_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL DEFAULT 'Windows Desktop',
  token_hash TEXT UNIQUE NOT NULL,
  last_used_at TEXT NOT NULL,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS desktop_idempotency (
  idempotency_key TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (idempotency_key, user_id)
);

CREATE TABLE IF NOT EXISTS share_links (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  share_slug TEXT UNIQUE NOT NULL,
  include_notes INT4 NOT NULL DEFAULT 0,
  revoked INT4 NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

INSERT INTO schema_migrations (version, applied_at) VALUES
  ('001_user_handwriting_font', NOW()::TEXT),
  ('002_habit_measurements_challenges_desktop', NOW()::TEXT),
  ('003_desktop_idempotency_and_expiry', NOW()::TEXT)
ON CONFLICT (version) DO NOTHING;
