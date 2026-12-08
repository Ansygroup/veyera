-- Our own egress addresses, so a preview visit we made is not counted as a
-- dealer opening the link. Kept in the database so the list can grow without a
-- deploy; INTERNAL_IPS in wrangler.toml stays as the seed and fallback.
-- A row is matched by the same hash the visit log stores, never by a raw IP.

CREATE TABLE IF NOT EXISTS internal_ips (
  ip        TEXT PRIMARY KEY,
  note      TEXT,
  added_at  TEXT NOT NULL
);
