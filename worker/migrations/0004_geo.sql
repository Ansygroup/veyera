-- Coordinates for the showroom map, cached so the geocoder is asked once per address.
ALTER TABLE dealers ADD COLUMN geo_lat REAL;
ALTER TABLE dealers ADD COLUMN geo_lon REAL;
ALTER TABLE dealers ADD COLUMN geo_query TEXT;
