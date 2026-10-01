-- SKETCH·A·GAME — D1 schema (apply with: wrangler d1 execute sketchagame --file=schema.sql)
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  created_at INTEGER DEFAULT (unixepoch()),
  notify_delivered INTEGER DEFAULT 1,
  notify_decree INTEGER DEFAULT 1,
  notify_milestone INTEGER DEFAULT 1,
  notify_expiry INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS makers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  name TEXT NOT NULL,           -- first name only, ever
  age INTEGER,
  avatar TEXT DEFAULT 'jerry',
  created_at INTEGER DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,          -- slug, e.g. 'n-run'
  account_id INTEGER REFERENCES accounts(id),
  maker_id INTEGER REFERENCES makers(id),
  title TEXT,
  tier TEXT DEFAULT 'free',     -- free | rule | epic
  status TEXT DEFAULT 'live',   -- building | live | frozen | faded
  is_public INTEGER DEFAULT 0,
  url TEXT,
  free_expires_at INTEGER,      -- unixepoch, null for paid
  created_at INTEGER DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS saves (
  maker_id INTEGER NOT NULL REFERENCES makers(id),
  game_id TEXT NOT NULL,
  data TEXT,                    -- JSON blob from the game's save SDK
  updated_at INTEGER,
  PRIMARY KEY (maker_id, game_id)
);
CREATE TABLE IF NOT EXISTS device_codes (
  code TEXT PRIMARY KEY,
  maker_id INTEGER NOT NULL,
  account_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS events (      -- time-in-game + play counts, for the weekly digest
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  maker_id INTEGER,
  game_id TEXT,
  kind TEXT,                    -- play_start | play_minutes | build_minutes | external_play
  value INTEGER DEFAULT 1,
  at INTEGER DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_events_maker ON events (maker_id, at);
