-- Spec 2: AI rate-limit counters. Counts only; never request or response content.
-- One row per owner per route; a new window resets the count in place, so the table stays bounded.
CREATE TABLE ai_usage (
  owner_id   TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  route      TEXT NOT NULL,            -- 'calavera' | 'drill' | 'release'
  win        TEXT NOT NULL,            -- 'YYYY-MM-DD' (UTC) for live owners, 'life' for demo owners
  count      INTEGER NOT NULL,
  PRIMARY KEY (owner_id, route)
);

-- Shared daily cap across all demo owners.
CREATE TABLE ai_usage_global (
  scope      TEXT PRIMARY KEY,         -- 'demo'
  win        TEXT NOT NULL,            -- 'YYYY-MM-DD' (UTC)
  count      INTEGER NOT NULL
);
