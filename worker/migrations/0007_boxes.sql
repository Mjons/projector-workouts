-- Buddy rides (cardio/buddy.js): a guest's ride card waiting for their phone. The big screen locks it with a key that only travels
-- in the invite link, after the #, so the server holds locked bytes it can't read. Only the big screen that made the invite can
-- write it (wk is a hash of its write key). Gone 14 days after the last write.
CREATE TABLE boxes (
  id TEXT PRIMARY KEY,   -- the invite's id (12 characters, from the link)
  wk TEXT NOT NULL,      -- SHA-256 of the big screen's write key
  data TEXT NOT NULL,    -- the locked cards (AES-GCM, base64url)
  exp INTEGER NOT NULL
);
CREATE INDEX boxes_exp ON boxes (exp);
