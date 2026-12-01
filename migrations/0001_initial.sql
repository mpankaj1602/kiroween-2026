-- Generated from .kiro/specs/vault-checkin-release/design.md (D1 Schema)

-- Owners (one row per registered user)
CREATE TABLE owners (
  id                          TEXT PRIMARY KEY,          -- UUID
  email                       TEXT UNIQUE,               -- NULL for judge/throwaway demo accounts
  display_name                TEXT,                      -- optional friendly name
  wrapped_vault_key           TEXT,                      -- base64(AES-KW wrapped Vault_Key); NULL until vault created
  pbkdf2_salt                 TEXT,                      -- base64(16-byte random salt); NULL until vault created
  iteration_count             INTEGER NOT NULL DEFAULT 600000,
  threshold_k                 INTEGER,                   -- Shamir threshold k; NULL until contacts configured
  demo_mode                   INTEGER NOT NULL DEFAULT 0, -- 0=off, 1=on
  disclaimer_acknowledged_at  INTEGER,                   -- Unix epoch ms; NULL until owner acknowledges
  ping_token_hash             TEXT UNIQUE,               -- SHA-256(Ping_Token), hex-encoded; NULL until owner generates a ping token
  created_at                  INTEGER NOT NULL,          -- Unix epoch ms
  updated_at                  INTEGER NOT NULL
);

-- Magic links (one row per outstanding link)
CREATE TABLE magic_links (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,      -- SHA-256(token), hex-encoded
  expires_at      INTEGER NOT NULL,          -- Unix epoch ms (created + 15 min)
  used_at         INTEGER                    -- NULL = not yet used
);

-- Sessions
CREATE TABLE sessions (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,      -- SHA-256(session token); the plaintext token is never stored
  created_at      INTEGER NOT NULL,
  last_seen_at    INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL           -- rolling 7-day expiry from last_seen_at
);
-- The raw session token is set as an HttpOnly, Secure, SameSite=Strict cookie on the Set-Cookie response header
-- when the magic link is verified. The token_hash column stores SHA-256(token) only; the plaintext token is never stored.

-- Vault entries (ciphertext only; server never sees plaintext)
CREATE TABLE vault_entries (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  entry_type      TEXT NOT NULL,             -- 'letter' | 'account' | 'wish' | 'contact'
  ciphertext      BLOB NOT NULL,             -- AES-GCM encrypted title+body JSON
  iv              BLOB NOT NULL,             -- 12-byte AES-GCM IV
  ai_flag         INTEGER NOT NULL DEFAULT 0,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

-- Trusted contacts
CREATE TABLE contacts (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  encrypted_share BLOB,                      -- AES-GCM(share, Vault_Key); NULL until shares generated
  share_iv        BLOB,                      -- IV for the encrypted_share
  delivery_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'sent' | 'failed'
  created_at      INTEGER NOT NULL
);

-- Check-in state machine (one row per owner)
CREATE TABLE checkin_state (
  owner_id            TEXT PRIMARY KEY REFERENCES owners(id) ON DELETE CASCADE,
  state               TEXT NOT NULL DEFAULT 'ACTIVE',
                      -- 'ACTIVE' | 'OVERDUE' | 'FINAL_REMINDER' | 'GRACE' | 'RELEASED'
  interval_days       INTEGER NOT NULL DEFAULT 30,
  last_checkin_at     INTEGER NOT NULL,      -- Unix epoch ms
  overdue_at          INTEGER,               -- when first reminder was sent
  final_reminder_at   INTEGER,               -- when second reminder was sent
  grace_start_at      INTEGER,               -- when GRACE was entered
  released_at         INTEGER,               -- when RELEASED was entered
  last_ping_at        INTEGER                -- Unix epoch ms of most recent valid Proof_Of_Life_Ping; NULL until first ping
);

-- Check-in link tokens
CREATE TABLE checkin_links (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,
  expires_at      INTEGER NOT NULL,          -- interval_days + 48 h from creation
  used_at         INTEGER
);

-- Release links (one per contact per release event)
CREATE TABLE release_links (
  id              TEXT PRIMARY KEY,
  contact_id      TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE,
  created_at      INTEGER NOT NULL,
  used_at         INTEGER,                    -- NULL = not yet used
  delivery_status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'sent' | 'failed' | 'permanently_failed'
  failure_count   INTEGER NOT NULL DEFAULT 0  -- incremented on each Resend non-2xx; max 3 before permanent failure
);

-- Demo outbox (in-app email substitute for demo mode)
CREATE TABLE demo_outbox (
  id              TEXT PRIMARY KEY,
  owner_id        TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  recipient       TEXT NOT NULL,
  subject         TEXT NOT NULL,
  body            TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);

-- Demo sessions (throwaway judge accounts)
CREATE TABLE demo_sessions (
  owner_id        TEXT PRIMARY KEY REFERENCES owners(id) ON DELETE CASCADE,
  created_at      INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL           -- created_at + 2 h
);

CREATE INDEX idx_sessions_owner ON sessions(owner_id);
CREATE INDEX idx_vault_entries_owner ON vault_entries(owner_id);
CREATE INDEX idx_contacts_owner ON contacts(owner_id);
