-- Usage counts (track.js): what gets used, so the app can be improved. Counts only, never content: no names, weights, health answers or notes.
-- A household is a made-up id worked out on the device from its pairing code (slowly, one way); the pairing code itself never comes here.
-- Only a coach's board is tied to an account; households stay anonymous.
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,            -- when it happened, as the device said (kept only if it is within the last week)
  dev TEXT NOT NULL,              -- a random id per browser
  house TEXT NOT NULL DEFAULT '', -- the household's made-up id; empty for the coach board
  account TEXT,                   -- coach board only: the coach's account, when signed in
  app TEXT NOT NULL,              -- 'workout', 'cardio' or 'coach'
  role TEXT NOT NULL DEFAULT '',  -- 'remote', 'screen' or 'board'
  name TEXT NOT NULL,             -- 'open', 'linked', 'start', 'end', 'client', 'send'
  props TEXT NOT NULL DEFAULT '{}' -- a few numbers and short labels, as JSON
);
CREATE INDEX events_at ON events (at);
CREATE INDEX events_house ON events (house, name, at);

-- One row per household: when it was first and last seen, and how many sessions its history already held the first time (0 = new to the app).
CREATE TABLE houses (
  house TEXT PRIMARY KEY,
  first INTEGER NOT NULL,
  last INTEGER NOT NULL,
  n0 INTEGER
);
