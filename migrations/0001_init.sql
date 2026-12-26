-- Sky Rush schema (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS events (
  code        TEXT PRIMARY KEY,           -- short public event code, e.g. LIVE
  name        TEXT NOT NULL,
  op_hash     TEXT NOT NULL,              -- SHA-256 of the operator key (key itself is never stored)
  status      TEXT NOT NULL DEFAULT 'open', -- open | closed | sudden_death
  reset_at    INTEGER NOT NULL DEFAULT 0, -- scores older than this are hidden (soft reset)
  reveal      INTEGER NOT NULL DEFAULT 0, -- 1 while the winner reveal is on the big screen
  sd_ids      TEXT,                       -- JSON array of score ids in the sudden-death tie-break
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id          TEXT PRIMARY KEY,
  event_code  TEXT NOT NULL,
  kind        TEXT NOT NULL,              -- main | duel
  started_at  INTEGER NOT NULL,
  used        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scores (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  event_code  TEXT NOT NULL,
  name        TEXT NOT NULL,
  score       INTEGER NOT NULL,
  aim         INTEGER NOT NULL DEFAULT 0,
  trivia      INTEGER NOT NULL DEFAULT 0,
  accuracy    REAL NOT NULL DEFAULT 0,
  correct     INTEGER NOT NULL DEFAULT 0,
  best_combo  INTEGER NOT NULL DEFAULT 0,
  tiebreak_ms INTEGER,
  hidden      INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_board ON scores (event_code, hidden, score DESC, created_at);
CREATE INDEX IF NOT EXISTS idx_runs_event ON runs (event_code, started_at);
