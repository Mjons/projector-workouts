-- Which households are a coach's clients, for the owner's Usage page. The coach's board sends the list (POST /api/ev/roster): the same
-- made-up household ids the usage counts use (worked out on the device from the pairing code, one way), and when each joined.
-- No names and no pairing codes. A client taken off the board leaves this table with the board's next list.
CREATE TABLE roster (
  account TEXT NOT NULL,    -- the coach's account
  house TEXT NOT NULL,      -- the client household's made-up id (as in events.house)
  joined INTEGER,           -- when the board says they joined (empty for clients from before the board kept that)
  first INTEGER NOT NULL,   -- when the server was first told
  PRIMARY KEY (account, house)
);
CREATE INDEX roster_house ON roster (house);
