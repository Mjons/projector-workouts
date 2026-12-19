-- Settings the owner changes from the coach board. One row per setting; v is JSON.
-- draft_emails: the coach account emails let in to draft workouts with Claude, on top of the DRAFT_EMAILS secret.
CREATE TABLE settings (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  at INTEGER NOT NULL
);
