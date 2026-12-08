-- A lead the dealer has opened stops counting as new.
ALTER TABLE dealer_leads ADD COLUMN seen_at TEXT;
