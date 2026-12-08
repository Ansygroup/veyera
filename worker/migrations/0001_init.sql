-- Veyera dealer platform - schema, mirroring the live veyera-db exactly.
-- Tables are created only when missing so this file is safe to run against the
-- existing database (which already holds the earlier build's rows).

CREATE TABLE IF NOT EXISTS dealers (
  id           TEXT PRIMARY KEY,
  slug         TEXT UNIQUE NOT NULL,
  name         TEXT NOT NULL,
  city         TEXT NOT NULL,
  email        TEXT UNIQUE NOT NULL,
  phone        TEXT,
  whatsapp     TEXT,
  currency     TEXT NOT NULL DEFAULT 'EGP',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  units        TEXT DEFAULT 'km',
  is_demo      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  dealer_id  TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cars (
  id          TEXT PRIMARY KEY,
  dealer_id   TEXT NOT NULL,
  make        TEXT NOT NULL,
  model       TEXT NOT NULL,
  year        INTEGER NOT NULL,
  price       INTEGER NOT NULL,
  mileage     INTEGER NOT NULL DEFAULT 0,
  fuel        TEXT,
  gearbox     TEXT,
  body        TEXT,
  color       TEXT,
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'available',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  notes       TEXT NOT NULL DEFAULT '',
  title       TEXT NOT NULL DEFAULT ''
);

-- Photos for phase 1 live in D1 as bytes. The earlier build's car_images table
-- (a pointer to object storage) is left untouched and unused.
CREATE TABLE IF NOT EXISTS car_photos (
  id           TEXT PRIMARY KEY,
  dealer_id    TEXT NOT NULL,
  car_id       TEXT NOT NULL,
  position     INTEGER NOT NULL DEFAULT 0,
  content_type TEXT NOT NULL,
  byte_size    INTEGER NOT NULL,
  bytes        BLOB NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS car_photos_car ON car_photos(car_id, position);
CREATE INDEX IF NOT EXISTS car_photos_dealer ON car_photos(dealer_id);
CREATE INDEX IF NOT EXISTS cars_dealer_status ON cars(dealer_id, status);
CREATE INDEX IF NOT EXISTS sessions_dealer ON sessions(dealer_id);
