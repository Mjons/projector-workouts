-- The owner's feedback inbox on the coach board: done = 1 once they have dealt with it.
ALTER TABLE feedback ADD COLUMN done INTEGER NOT NULL DEFAULT 0;
