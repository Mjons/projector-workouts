-- The post box (post.js): what a coach and a client send each other while the other one's app is shut. A join request, the coach's
-- answer, plans, workouts, weights, notes and terms. Each is locked on the device that sends it, so the server holds bytes it can't
-- read. The public relays still carry the same messages live; they don't reliably keep one for an app that is shut.
-- box:  who it is for, as a hash. A keyed box is the hash of a key only the two ends can work out (from the phone's own key).
--       A board's box of join requests is the hash of the board's id and public key; the board proves it holds the private key
--       before it may read or clear it.
-- k:    the message's own name inside the box.
-- kh:   for a join request, the hash of its sender's write key, so only that phone can change it or take it back ('' in a keyed box).
-- Gone when the reader has picked it up and cleared it, or 60 days after it was last sent.
CREATE TABLE post (
  box TEXT NOT NULL,
  k TEXT NOT NULL,
  kh TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL,
  at INTEGER NOT NULL,
  exp INTEGER NOT NULL,
  PRIMARY KEY (box, k, kh)
);
CREATE INDEX post_exp ON post (exp);
