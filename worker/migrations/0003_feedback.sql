-- Feedback sent from the menus (feedback.js). Kept, and emailed to FEEDBACK_TO; mailed = 0 until the email has gone (the nightly job tries again).
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  msg TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',
  info TEXT NOT NULL DEFAULT '',
  account TEXT,
  mailed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX feedback_mailed ON feedback (mailed, at);
