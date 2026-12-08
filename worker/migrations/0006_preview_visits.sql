-- One row per preview page load, so our own checks can be told apart from a
-- dealer actually opening the link. Additive only: showroom_views stays the
-- public counter, this is the detail behind it.
-- ip_hash is SHA-256(salt + ":" + ip), first 16 hex chars: enough to tell two
-- visitors apart, not enough to recover an address.

CREATE TABLE IF NOT EXISTS preview_visits (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  ts           TEXT NOT NULL,
  slug         TEXT NOT NULL,
  country      TEXT,
  ip_hash      TEXT,
  ua           TEXT,
  referer      TEXT,
  bot_score    INTEGER,
  is_internal  INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS preview_visits_slug_ts ON preview_visits (slug, ts);
