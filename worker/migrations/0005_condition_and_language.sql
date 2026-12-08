-- The car's own condition is a field, not a sentence in the description.
ALTER TABLE cars ADD COLUMN car_condition TEXT;

-- The language a showroom opens in for a visitor who has not picked one.
ALTER TABLE dealers ADD COLUMN default_lang TEXT;
