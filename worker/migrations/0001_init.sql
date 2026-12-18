-- burntout.app accounts. The server keeps locked boxes and the facts it needs to let people in; it never holds a key that opens them.
-- Times are milliseconds since 1970 (Date.now()).

-- One row per coach (and, later, per client).
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,           -- random, 16 characters
  kind TEXT NOT NULL,            -- 'coach' or 'client'
  name TEXT NOT NULL DEFAULT '',
  email TEXT UNIQUE,             -- lower case, proven with a code
  pw_salt TEXT,                  -- password option: the salt the phone stretches the password with
  pw_hash TEXT,                  -- SHA-256 of the half of the stretched password that is sent here
  pw_wrap TEXT,                  -- the vault key, locked with the other half (never sent)
  rc_salt TEXT,                  -- recovery code: salt
  rc_wrap TEXT,                  -- the vault key, locked with the recovery code
  vp_hash TEXT NOT NULL,         -- SHA-256 of the "vault proof": a value only a device holding the vault key can work out
  created INTEGER NOT NULL,
  deleted INTEGER                -- set when the person deletes the account; purged 30 days later
);

-- Passkeys ("the phone's lock").
CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,           -- credential id, base64url
  account TEXT NOT NULL,
  pub TEXT NOT NULL,             -- public key (COSE), base64url
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  prf_wrap TEXT,                 -- the vault key locked with this passkey's PRF secret, when the device gives one
  label TEXT,
  created INTEGER NOT NULL,
  last INTEGER
);
CREATE INDEX passkeys_account ON passkeys(account);

-- Signed-in devices. The cookie holds a random token; only its hash is kept.
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  account TEXT NOT NULL,
  label TEXT,
  created INTEGER NOT NULL,
  last INTEGER NOT NULL,
  exp INTEGER NOT NULL
);
CREATE INDEX sessions_account ON sessions(account);

-- Short-lived things: passkey challenges, email tickets.
CREATE TABLE pending (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  exp INTEGER NOT NULL
);

-- 6-digit email codes (hashed), one live code per address.
CREATE TABLE codes (
  email TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  exp INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL
);

-- Limits on tries: key -> count until reset.
CREATE TABLE rl (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  reset INTEGER NOT NULL
);

-- The coach board: the newest version number; the locked copies are in R2 (burntout-private, b/<account>/<version>).
CREATE TABLE boards (
  account TEXT PRIMARY KEY,
  ver INTEGER NOT NULL,
  at INTEGER NOT NULL,
  size INTEGER NOT NULL
);

-- "Approve from your phone": a new device asks, a signed-in one hands it the vault key, locked for that device only.
CREATE TABLE approvals (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,            -- 6 digits shown on the new device
  secret TEXT NOT NULL,          -- hash of what the new device polls with
  pub TEXT NOT NULL,             -- the new device's one-time public key
  label TEXT,
  account TEXT,                  -- set when a signed-in device approves
  epub TEXT,                     -- the approving device's one-time public key
  wrap TEXT,                     -- the vault key, locked for the new device
  token TEXT,                    -- the new device's session token, handed over once
  tries INTEGER NOT NULL DEFAULT 0,
  exp INTEGER NOT NULL
);
CREATE INDEX approvals_code ON approvals(code);

-- Local testing only: emails that would have been sent.
CREATE TABLE outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  at INTEGER NOT NULL
);
