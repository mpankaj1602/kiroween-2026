-- Failures from the Cron state-machine job (one owner failing must not block the others).
CREATE TABLE cron_errors (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT,
  message     TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
