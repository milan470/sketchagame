-- SKETCH·A·GAME — D1 schema
-- Apply with: wrangler d1 execute sketchagame --remote --file=schema.sql
-- Safe to re-run: every statement is IF NOT EXISTS.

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
CREATE INDEX IF NOT EXISTS idx_makers_account ON makers (account_id);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,          -- slug, e.g. 'n-run'
  account_id INTEGER REFERENCES accounts(id),
  maker_id INTEGER REFERENCES makers(id),
  title TEXT,
  tier TEXT DEFAULT 'free',     -- free | rule | epic
  status TEXT DEFAULT 'live',   -- building | live | frozen
  is_public INTEGER DEFAULT 0,
  url TEXT,
  created_at INTEGER DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_games_account ON games (account_id);
CREATE INDEX IF NOT EXISTS idx_games_public ON games (is_public);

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

-- Sign-in links are single use. The token carries a jti; this table is the
-- record of which ones have not been spent yet. Deleting the row spends it.
CREATE TABLE IF NOT EXISTS magic_links (
  jti TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Crude but sufficient throttle, so nobody can use /auth/start to post
-- sign-in emails at a stranger, or burn the email quota.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,      -- e.g. 'auth:someone@example.com'
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- Intake from the /start/ form. This is the order book.
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_name TEXT,
  parent_email TEXT NOT NULL,
  child_name TEXT,
  child_age INTEGER,
  plan TEXT,                    -- free | rule | epic
  idea TEXT,
  start_now INTEGER DEFAULT 0,  -- consented to the build starting inside the 14 days
  status TEXT DEFAULT 'new',    -- new | building | delivered | cancelled
  created_at INTEGER DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status, created_at);

CREATE TABLE IF NOT EXISTS events (      -- time-in-game + play counts, for the weekly digest
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account_id INTEGER,
  maker_id INTEGER,
  game_id TEXT,
  kind TEXT,                    -- play_minutes | build_minutes | external_play | decree_live
  value INTEGER DEFAULT 1,
  at INTEGER DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_events_maker ON events (maker_id, at);
CREATE INDEX IF NOT EXISTS idx_events_account ON events (account_id, at);
CREATE INDEX IF NOT EXISTS idx_events_game ON events (game_id, kind);
