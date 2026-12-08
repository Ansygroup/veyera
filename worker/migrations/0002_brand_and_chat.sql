-- Dealer identity for a white-label showroom, the optional Chatora chat, and
-- the leads a visitor leaves on the showroom page. Additive only.
ALTER TABLE dealers ADD COLUMN brand_color TEXT;
ALTER TABLE dealers ADD COLUMN logo_type TEXT;
ALTER TABLE dealers ADD COLUMN logo_bytes BLOB;
ALTER TABLE dealers ADD COLUMN address TEXT;
ALTER TABLE dealers ADD COLUMN map_url TEXT;
ALTER TABLE dealers ADD COLUMN hours TEXT;
ALTER TABLE dealers ADD COLUMN about TEXT;
ALTER TABLE dealers ADD COLUMN chatora_key TEXT;
ALTER TABLE dealers ADD COLUMN chatora_on INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS dealer_leads (
  id TEXT PRIMARY KEY,
  dealer_id TEXT NOT NULL,
  car_id TEXT,
  car_title TEXT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dealer_leads_dealer ON dealer_leads (dealer_id, created_at DESC);
