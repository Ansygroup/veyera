-- Veyera dealer platform - phase 1 schema (Cloudflare D1 / SQLite dialect)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS dealers (
  id                  TEXT PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name                TEXT NOT NULL,
  slug                TEXT NOT NULL UNIQUE,
  password_hash       TEXT NOT NULL,
  password_salt       TEXT NOT NULL,
  password_iterations INTEGER NOT NULL,
  created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,           -- sha256(session token), hex
  dealer_id   TEXT NOT NULL REFERENCES dealers(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_dealer ON sessions(dealer_id);

CREATE TABLE IF NOT EXISTS cars (
  id          TEXT PRIMARY KEY,
  dealer_id   TEXT NOT NULL REFERENCES dealers(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  price       INTEGER,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS cars_dealer ON cars(dealer_id);
