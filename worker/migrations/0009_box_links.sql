-- Linked Player 2 (the standing link in cardio/buddy.js): a friend's box is written after every workout they do at another home.
-- seen: when the friend's app last picked the box up, so the home that writes it can say so and stop after 60 quiet days.
-- rk:   SHA-256 of the reader's key (worked out from the link's key on both sides), so only the friend's app can set stop.
-- stop: the friend's app said "stop receiving". The writer is told on its next write.
ALTER TABLE boxes ADD COLUMN seen INTEGER;
ALTER TABLE boxes ADD COLUMN rk TEXT;
ALTER TABLE boxes ADD COLUMN stop INTEGER;
