import { PBKDF2_ITERATIONS, hashPassword, newId, newSessionToken, sha256Hex, SESSION_DAYS, type StoredPassword } from "./auth";
import { slugify } from "./validate";

export type DealerRow = {
  id: string;
  email: string;
  name: string;
  slug: string;
  password_hash: string;
  password_salt: string;
  password_iterations?: number;
  created_at: string;
};

/** The live dealers table has no iteration column, so the count lives in code. */
export const DEFAULT_ITERATIONS = PBKDF2_ITERATIONS;

export type Dealer = Pick<DealerRow, "id" | "email" | "name" | "slug">;

/** The white-label fields a showroom page renders. Every one is optional: an
 * empty field means the dealer has not filled it in, never a made-up value. */
export type DealerProfile = Dealer & {
  city: string | null;
  phone: string | null;
  currency: string | null;
  brand_color: string | null;
  logo_type: string | null;
  address: string | null;
  map_url: string | null;
  whatsapp: string | null;
  hours: string | null;
  about: string | null;
  chatora_key: string | null;
  chatora_on: number;
  geo_lat: number | null;
  geo_lon: number | null;
  geo_query: string | null;
  default_lang: string | null;
};

const PROFILE_COLUMNS =
  "id, email, name, slug, city, phone, currency, brand_color, logo_type, address, map_url, whatsapp, hours, about, chatora_key, chatora_on, geo_lat, geo_lon, geo_query, default_lang";

export async function profileById(db: D1Database, id: string): Promise<DealerProfile | null> {
  return (await db.prepare(`SELECT ${PROFILE_COLUMNS} FROM dealers WHERE id = ?`).bind(id).first<DealerProfile>()) ?? null;
}

export async function profileBySlug(db: D1Database, slug: string): Promise<DealerProfile | null> {
  return (await db.prepare(`SELECT ${PROFILE_COLUMNS} FROM dealers WHERE slug = ?`).bind(slug).first<DealerProfile>()) ?? null;
}

export type BrandInput = {
  name: string;
  city: string;
  slug?: string;
  brand_color: string | null;
  address: string | null;
  map_url: string | null;
  whatsapp: string | null;
  hours: string | null;
  about: string | null;
  default_lang: string | null;
};

export async function updateBrand(db: D1Database, dealerId: string, brand: BrandInput): Promise<void> {
  await db
    .prepare(
      "UPDATE dealers SET name = ?, city = ?, brand_color = ?, address = ?, map_url = ?, whatsapp = ?, hours = ?, about = ?, default_lang = ? WHERE id = ?",
    )
    .bind(brand.name, brand.city, brand.brand_color, brand.address, brand.map_url, brand.whatsapp, brand.hours, brand.about, brand.default_lang, dealerId)
    .run();
}

/** Change the showroom's address on the web. A slug someone else already has is
 *  refused rather than silently made into a near-copy. */
export async function setSlug(db: D1Database, dealerId: string, wanted: string): Promise<string> {
  const slug = slugify(wanted);
  const taken = await db.prepare("SELECT id FROM dealers WHERE slug = ?").bind(slug).first<{ id: string }>();
  if (taken && taken.id !== dealerId) throw new Conflict("slug taken");
  await db.prepare("UPDATE dealers SET slug = ? WHERE id = ?").bind(slug, dealerId).run();
  return slug;
}

export type LeadInput = { name: string; phone: string; carId: string | null; carTitle: string | null; message: string | null };

export type LeadRow = {
  id: string;
  dealer_id: string;
  car_id: string | null;
  car_title: string | null;
  name: string;
  phone: string;
  message: string | null;
  created_at: string;
  seen_at: string | null;
};

export async function addLead(db: D1Database, dealerId: string, lead: LeadInput): Promise<LeadRow> {
  const row: LeadRow = {
    id: newId("lead"),
    dealer_id: dealerId,
    car_id: lead.carId,
    car_title: lead.carTitle,
    name: lead.name,
    phone: lead.phone,
    message: lead.message,
    created_at: new Date().toISOString(),
    seen_at: null,
  };
  await db
    .prepare(
      "INSERT INTO dealer_leads (id, dealer_id, car_id, car_title, name, phone, message, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)",
    )
    .bind(row.id, row.dealer_id, row.car_id, row.car_title, row.name, row.phone, row.message, row.created_at)
    .run();
  return row;
}

export async function listLeads(db: D1Database, dealerId: string, limit = 100): Promise<LeadRow[]> {
  const res = await db
    .prepare("SELECT * FROM dealer_leads WHERE dealer_id = ? ORDER BY created_at DESC LIMIT ?")
    .bind(dealerId, limit)
    .all<LeadRow>();
  return res.results;
}

export async function countNewLeads(db: D1Database, dealerId: string): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM dealer_leads WHERE dealer_id = ? AND seen_at IS NULL")
    .bind(dealerId)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function markLeadsSeen(db: D1Database, dealerId: string): Promise<void> {
  await db.prepare("UPDATE dealer_leads SET seen_at = ? WHERE dealer_id = ? AND seen_at IS NULL").bind(new Date().toISOString(), dealerId).run();
}

export async function setGeo(db: D1Database, dealerId: string, lat: number | null, lon: number | null, query: string | null): Promise<void> {
  await db.prepare("UPDATE dealers SET geo_lat = ?, geo_lon = ?, geo_query = ? WHERE id = ?").bind(lat, lon, query, dealerId).run();
}

export async function setChatora(db: D1Database, dealerId: string, key: string | null, on: boolean): Promise<void> {
  await db.prepare("UPDATE dealers SET chatora_key = ?, chatora_on = ? WHERE id = ?").bind(key, on ? 1 : 0, dealerId).run();
}

/** Published cars that fit a visitor's budget, for the chat's recommendation. */
export async function matchCars(db: D1Database, dealerId: string, budget: number | null, limit = 3): Promise<CarRow[]> {
  const sql = budget
    ? "SELECT * FROM cars WHERE dealer_id = ? AND status = 'published' AND price > 0 AND price <= ? ORDER BY price ASC LIMIT ?"
    : "SELECT * FROM cars WHERE dealer_id = ? AND status = 'published' ORDER BY created_at DESC LIMIT ?";
  const stmt = budget ? db.prepare(sql).bind(dealerId, budget, limit) : db.prepare(sql).bind(dealerId, limit);
  return (await stmt.all<CarRow>()).results;
}

export async function setLogo(db: D1Database, dealerId: string, contentType: string, bytes: Uint8Array): Promise<void> {
  await db.prepare("UPDATE dealers SET logo_type = ?, logo_bytes = ? WHERE id = ?").bind(contentType, bytes, dealerId).run();
}

export async function logoOf(db: D1Database, dealerId: string): Promise<{ logo_type: string; logo_bytes: number[] | ArrayBuffer } | null> {
  return (
    (await db
      .prepare("SELECT logo_type, logo_bytes FROM dealers WHERE id = ? AND logo_bytes IS NOT NULL")
      .bind(dealerId)
      .first<{ logo_type: string; logo_bytes: number[] | ArrayBuffer }>()) ?? null
  );
}

export type CarRow = {
  id: string;
  dealer_id: string;
  title: string;
  price: number | null;
  year: number | null;
  make: string;
  model: string;
  mileage: number | null;
  notes: string;
  status: string;
  description: string;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  car_condition: string | null;
  created_at: string;
  updated_at: string;
};

export type CarInput = {
  title: string;
  price: number | null;
  year: number | null;
  make: string;
  model: string;
  mileage: number | null;
  notes: string;
  status: string;
  description: string;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  car_condition: string;
};

export type PhotoRow = {
  id: string;
  dealer_id: string;
  car_id: string;
  position: number;
  content_type: string;
  byte_size: number;
  created_at: string;
};

export const MAX_PHOTOS_PER_CAR = 6;
export const MAX_PHOTO_BYTES = 900_000;
export const CAR_COLUMNS =
  "id, dealer_id, title, price, year, make, model, mileage, notes, status, description, fuel, gearbox, body, color, car_condition, created_at, updated_at";

/** The live cars table predates this column; it is added once, on first use. */
const conditionColumnReady = new WeakSet<D1Database>();
export async function ensureConditionColumn(db: D1Database): Promise<void> {
  if (conditionColumnReady.has(db)) return;
  try {
    await db.prepare("ALTER TABLE cars ADD COLUMN car_condition TEXT").run();
  } catch {
    // already there
  }
  conditionColumnReady.add(db);
}

/** The live dealers table predates the default-language column, so it is added
 *  on first use instead of in a migration nobody runs. */
const langColumnReady = new WeakSet<D1Database>();

export async function ensureDefaultLangColumn(db: D1Database): Promise<void> {
  if (langColumnReady.has(db)) return;
  try {
    await db.prepare("ALTER TABLE dealers ADD COLUMN default_lang TEXT").run();
  } catch {
    // already there
  }
  langColumnReady.add(db);
}

export class Conflict extends Error {}

const publicDealer = (row: DealerRow): Dealer => ({
  id: row.id,
  email: row.email,
  name: row.name,
  slug: row.slug,
});

async function uniqueSlug(db: D1Database, name: string): Promise<string> {
  const base = slugify(name);
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const taken = await db.prepare("SELECT 1 AS one FROM dealers WHERE slug = ?").bind(candidate).first();
    if (!taken) return candidate;
  }
  return `${base}-${newId("s")}`;
}

export async function createDealer(
  db: D1Database,
  input: {
    email: string;
    name: string;
    password: string;
    city?: string;
    phone?: string;
    whatsapp?: string;
    default_lang?: string;
  },
): Promise<Dealer> {
  const existing = await db.prepare("SELECT id FROM dealers WHERE email = ?").bind(input.email).first();
  if (existing) throw new Conflict("email already registered");

  const stored = await hashPassword(input.password);
  const row: DealerRow = {
    id: newId("dlr"),
    email: input.email,
    name: input.name,
    slug: await uniqueSlug(db, input.name),
    password_hash: stored.hash,
    password_salt: stored.salt,
    created_at: new Date().toISOString(),
  };

  await db
    .prepare(
      "INSERT INTO dealers (id, email, name, slug, city, phone, whatsapp, currency, password_hash, password_salt, created_at, default_lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      row.id,
      row.email,
      row.name,
      row.slug,
      input.city ?? "",
      input.phone ?? "",
      input.whatsapp ?? "",
      "EGP",
      row.password_hash,
      row.password_salt,
      row.created_at,
      input.default_lang ?? "",
    )
    .run();

  return publicDealer(row);
}

export async function findDealerByEmail(db: D1Database, email: string): Promise<DealerRow | null> {
  return (await db.prepare("SELECT * FROM dealers WHERE email = ?").bind(email).first<DealerRow>()) ?? null;
}

export async function findDealerRowById(db: D1Database, id: string): Promise<DealerRow | null> {
  return (await db.prepare("SELECT * FROM dealers WHERE id = ?").bind(id).first<DealerRow>()) ?? null;
}

export async function setDealerPassword(db: D1Database, dealerId: string, stored: StoredPassword): Promise<void> {
  await db
    .prepare("UPDATE dealers SET password_hash = ?, password_salt = ? WHERE id = ?")
    .bind(stored.hash, stored.salt, dealerId)
    .run();
}

/** Drops every session of a dealer except the one that made the change. */
export async function deleteOtherSessions(db: D1Database, dealerId: string, keepToken: string): Promise<number> {
  const keep = await sha256Hex(keepToken);
  const res = await db
    .prepare("DELETE FROM sessions WHERE dealer_id = ? AND token_hash != ?")
    .bind(dealerId, keep)
    .run();
  return res.meta.changes ?? 0;
}

export function storedPassword(row: DealerRow): StoredPassword {
  return { hash: row.password_hash, salt: row.password_salt, iterations: row.password_iterations ?? DEFAULT_ITERATIONS };
}

export async function createSession(db: D1Database, dealerId: string): Promise<{ token: string; maxAge: number }> {
  const token = newSessionToken();
  const id = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db
    .prepare("INSERT INTO sessions (token_hash, dealer_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(id, dealerId, now.toISOString(), expires.toISOString())
    .run();
  return { token, maxAge: SESSION_DAYS * 24 * 60 * 60 };
}

/** Resolves a session token to the dealer it belongs to, or null when expired/unknown. */
export async function sessionDealer(db: D1Database, token: string): Promise<Dealer | null> {
  const id = await sha256Hex(token);
  const row = await db
    .prepare(
      "SELECT d.id, d.email, d.name, d.slug FROM sessions s JOIN dealers d ON d.id = s.dealer_id WHERE s.token_hash = ? AND s.expires_at > ?",
    )
    .bind(id, new Date().toISOString())
    .first<Dealer>();
  return row ?? null;
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  const id = await sha256Hex(token);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(id).run();
}

/**
 * The live cars table requires price, year, make and model, so "unknown" is
 * stored as 0 or ''. Reads turn those back into null so the API never shows a
 * fake number.
 */
const shapeCar = (row: CarRow): CarRow => ({
  ...row,
  price: row.price === 0 ? null : row.price,
  year: row.year === 0 ? null : row.year,
});

/** Cars belonging to one dealer. Every read is filtered by dealer_id. */
export async function listCars(db: D1Database, dealerId: string): Promise<CarRow[]> {
  const { results } = await db
    .prepare(`SELECT ${CAR_COLUMNS} FROM cars WHERE dealer_id = ? ORDER BY created_at DESC`)
    .bind(dealerId)
    .all<CarRow>();
  return (results ?? []).map(shapeCar);
}

/** One car, only when it belongs to this dealer. Another dealer's id returns null, not 403. */
export async function getCar(db: D1Database, dealerId: string, carId: string): Promise<CarRow | null> {
  const row = await db
      .prepare(`SELECT ${CAR_COLUMNS} FROM cars WHERE id = ? AND dealer_id = ?`)
      .bind(carId, dealerId)
    .first<CarRow>();
  return row ? shapeCar(row) : null;
}

export async function createCar(db: D1Database, dealerId: string, input: CarInput): Promise<CarRow> {
  const now = new Date().toISOString();
  const row: CarRow = {
    id: newId("car"),
    dealer_id: dealerId,
    ...input,
    price: input.price ?? 0,
    year: input.year ?? 0,
    make: input.make ?? "",
    model: input.model ?? "",
    mileage: input.mileage ?? 0,
    notes: input.notes ?? "",
    description: input.description ?? "",
    fuel: input.fuel ?? "",
    gearbox: input.gearbox ?? "",
    body: input.body ?? "",
    color: input.color ?? "",
    car_condition: input.car_condition ?? "",
    status: input.status || "available",
    created_at: now,
    updated_at: now,
  };
  await db
    .prepare(
      "INSERT INTO cars (id, dealer_id, title, price, year, make, model, mileage, notes, status, description, fuel, gearbox, body, color, car_condition, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(
      row.id,
      row.dealer_id,
      carTitle(row),
      row.price,
      row.year,
      row.make,
      row.model,
      row.mileage,
      row.notes,
      row.status,
      row.description ?? "",
      row.fuel ?? "",
      row.gearbox ?? "",
      row.body ?? "",
      row.color ?? "",
      row.car_condition ?? "",
      row.created_at,
      row.updated_at,
    )
    .run();
  return shapeCar(row);
}

/** Updates only the fields given, and only on a car this dealer owns. */
export async function updateCar(
  db: D1Database,
  dealerId: string,
  carId: string,
  patch: Partial<CarInput>,
): Promise<CarRow | null> {
  const current = await getCar(db, dealerId, carId);
  if (!current) return null;
  const next: CarRow = { ...current, ...patch };
  next.title = carTitle(next);
  await db
    .prepare(
      "UPDATE cars SET title = ?, price = ?, year = ?, make = ?, model = ?, mileage = ?, notes = ?, status = ?, description = ?, fuel = ?, gearbox = ?, body = ?, color = ?, car_condition = ?, updated_at = ? WHERE id = ? AND dealer_id = ?",
    )
    .bind(
      next.title,
      next.price ?? 0,
      next.year ?? 0,
      next.make,
      next.model,
      next.mileage ?? 0,
      next.notes,
      next.status,
      next.description ?? "",
      next.fuel ?? "",
      next.gearbox ?? "",
      next.body ?? "",
      next.color ?? "",
      next.car_condition ?? "",
      new Date().toISOString(),
      carId,
      dealerId,
    )
    .run();
  return getCar(db, dealerId, carId);
}

export async function deleteCar(db: D1Database, dealerId: string, carId: string): Promise<boolean> {
  // The live cars table has no foreign keys, so photos are cleared explicitly.
  await db.prepare("DELETE FROM car_photos WHERE car_id = ? AND dealer_id = ?").bind(carId, dealerId).run();
  const res = await db.prepare("DELETE FROM cars WHERE id = ? AND dealer_id = ?").bind(carId, dealerId).run();
  return Boolean(res.meta && Number(res.meta.changes) > 0);
}

/** Remove a dealer and everything that hangs off them. No foreign keys, so each
 *  table is cleared by hand and in order: photos, cars, leads, sessions, dealer. */
export async function deleteDealerAccount(db: D1Database, dealerId: string): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM car_photos WHERE dealer_id = ?").bind(dealerId),
    db.prepare("DELETE FROM cars WHERE dealer_id = ?").bind(dealerId),
    db.prepare("DELETE FROM dealer_leads WHERE dealer_id = ?").bind(dealerId),
    db.prepare("DELETE FROM sessions WHERE dealer_id = ?").bind(dealerId),
    db.prepare("DELETE FROM dealers WHERE id = ?").bind(dealerId),
  ]);
}

export async function countPhotos(db: D1Database, carId: string): Promise<number> {
  const row = await db.prepare("SELECT count(*) AS n FROM car_photos WHERE car_id = ?").bind(carId).first<{ n: number }>();
  return row ? Number(row.n) : 0;
}

export async function listPhotos(db: D1Database, dealerId: string, carId: string): Promise<PhotoRow[]> {
  const { results } = await db
    .prepare(
      "SELECT id, dealer_id, car_id, position, content_type, byte_size, created_at FROM car_photos WHERE car_id = ? AND dealer_id = ? ORDER BY position ASC",
    )
    .bind(carId, dealerId)
    .all<PhotoRow>();
  return results ?? [];
}

/** Stores one photo for a car the dealer owns. Ownership is checked by the caller. */
export async function addPhoto(
  db: D1Database,
  dealerId: string,
  carId: string,
  contentType: string,
  bytes: Uint8Array,
): Promise<PhotoRow> {
  const position = await countPhotos(db, carId);
  const row: PhotoRow = {
    id: newId("ph"),
    dealer_id: dealerId,
    car_id: carId,
    position,
    content_type: contentType,
    byte_size: bytes.byteLength,
    created_at: new Date().toISOString(),
  };
  await db
    .prepare(
      "INSERT INTO car_photos (id, dealer_id, car_id, position, content_type, byte_size, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(row.id, row.dealer_id, row.car_id, row.position, row.content_type, row.byte_size, bytes, row.created_at)
    .run();
  return row;
}

export async function deletePhoto(
  db: D1Database,
  dealerId: string,
  carId: string,
  photoId: string,
): Promise<boolean> {
  const res = await db
    .prepare("DELETE FROM car_photos WHERE id = ? AND car_id = ? AND dealer_id = ?")
    .bind(photoId, carId, dealerId)
    .run();
  return Boolean(res.meta && Number(res.meta.changes) > 0);
}

/** D1 hands blobs back as a plain number array in the Workers runtime, and as a
 * typed array in tests. Normalise both to bytes before anything serves them. */
export function toBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (Array.isArray(value)) return Uint8Array.from(value as number[]);
  return new Uint8Array(0);
}

/** Public photo bytes by id. The id is unguessable, which is what makes it safe to serve. */
export async function getPhoto(
  db: D1Database,
  photoId: string,
): Promise<{ bytes: Uint8Array; content_type: string } | null> {
  const row = await db
    .prepare("SELECT bytes, content_type FROM car_photos WHERE id = ?")
    .bind(photoId)
    .first<{ bytes: unknown; content_type: string }>();
  if (!row) return null;
  return { bytes: toBytes(row.bytes), content_type: row.content_type };
}

export async function findDealerBySlug(db: D1Database, slug: string): Promise<Dealer | null> {
  return (
    (await db.prepare("SELECT id, email, name, slug FROM dealers WHERE slug = ?").bind(slug).first<Dealer>()) ?? null
  );
}

/** Every car the dealer has: a car added in the dashboard is on the page at once. */
export async function listPublishedCars(db: D1Database, dealerId: string): Promise<CarRow[]> {
  const { results } = await db
    .prepare(`SELECT ${CAR_COLUMNS} FROM cars WHERE dealer_id = ? ORDER BY created_at DESC`)
    .bind(dealerId)
    .all<CarRow>();
  return (results ?? []).map(shapeCar);
}

/** Photo ids per car, in display order, for one dealer. */
export async function photoIdsByCar(db: D1Database, dealerId: string): Promise<Map<string, string[]>> {
  const { results } = await db
    .prepare("SELECT car_id, id FROM car_photos WHERE dealer_id = ? ORDER BY position ASC")
    .bind(dealerId)
    .all<{ car_id: string; id: string }>();
  const map = new Map<string, string[]>();
  for (const row of results ?? []) {
    const list = map.get(row.car_id) ?? [];
    list.push(row.id);
    map.set(row.car_id, list);
  }
  return map;
}

/** "2022 Kia Sportage" — the one title every surface shows. */
export function carTitle(car: { year: number | null; make: string; model: string }): string {
  return [car.year || "", car.make || "", car.model || ""].map((part) => String(part).trim()).filter(Boolean).join(" ") || "Car";
}

export type LeadApiRow = LeadRow & { make: string | null; model: string | null; year: number | null };

/** Leads with the car they are about, newest first, for the dashboard. */
export async function leadsForApi(db: D1Database, dealerId: string, limit = 100): Promise<LeadApiRow[]> {
  const res = await db
    .prepare(
      "SELECT l.*, c.make AS make, c.model AS model, c.year AS year FROM dealer_leads l LEFT JOIN cars c ON c.id = l.car_id WHERE l.dealer_id = ? ORDER BY l.created_at DESC LIMIT ?",
    )
    .bind(dealerId, limit)
    .all<LeadApiRow>();
  return res.results ?? [];
}

/** Which car a photo belongs to, scoped to its dealer. */
export async function findPhotoCar(db: D1Database, dealerId: string, photoId: string): Promise<{ car_id: string } | null> {
  return (
    (await db
      .prepare("SELECT car_id FROM car_photos WHERE id = ? AND dealer_id = ?")
      .bind(photoId, dealerId)
      .first<{ car_id: string }>()) ?? null
  );
}

export async function clearLogo(db: D1Database, dealerId: string): Promise<void> {
  await db.prepare("UPDATE dealers SET logo_type = NULL, logo_bytes = NULL WHERE id = ?").bind(dealerId).run();
}

/** One published car by id, with its dealer — what a buyer's link opens. */
export async function getPublicCar(
  db: D1Database,
  carId: string,
): Promise<{ car: CarRow; dealer: DealerProfile } | null> {
  const car = await db
    .prepare(`SELECT ${CAR_COLUMNS} FROM cars WHERE id = ?`)
    .bind(carId)
    .first<CarRow>();
  if (!car) return null;
  const dealer = await profileById(db, car.dealer_id);
  if (!dealer) return null;
  return { car: shapeCar(car), dealer };
}

/** Published photo ids for one car, in order. */
export async function photoIdsFor(db: D1Database, carId: string): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT id FROM car_photos WHERE car_id = ? ORDER BY position ASC")
    .bind(carId)
    .all<{ id: string }>();
  return (results ?? []).map((row) => row.id);
}
