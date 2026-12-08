-- Step 2: the fields a dealer fills in for a car, plus its photos.
-- price is whole EGP, mileage whole km. Photos live in D1 as BLOBs for phase 1
-- (R2 is not enabled on the account, and KV is reserved for another app).
ALTER TABLE cars ADD COLUMN year INTEGER;
ALTER TABLE cars ADD COLUMN make TEXT NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN model TEXT NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN mileage INTEGER;
ALTER TABLE cars ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE cars ADD COLUMN status TEXT NOT NULL DEFAULT 'draft';
ALTER TABLE cars ADD COLUMN updated_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS cars_dealer_status ON cars(dealer_id, status);

CREATE TABLE IF NOT EXISTS car_photos (
  id           TEXT PRIMARY KEY,
  dealer_id    TEXT NOT NULL REFERENCES dealers(id) ON DELETE CASCADE,
  car_id       TEXT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL DEFAULT 0,
  content_type TEXT NOT NULL,
  byte_size    INTEGER NOT NULL,
  bytes        BLOB NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS car_photos_car ON car_photos(car_id, position);
CREATE INDEX IF NOT EXISTS car_photos_dealer ON car_photos(dealer_id);
