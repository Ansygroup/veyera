import { hashPassword, newId, newSessionToken, sha256Hex, SESSION_DAYS, type StoredPassword } from "./auth";
import { slugify } from "./validate";

export type DealerRow = {
  id: string;
  email: string;
  name: string;
  slug: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  created_at: string;
};

export type Dealer = Pick<DealerRow, "id" | "email" | "name" | "slug">;

export type CarRow = {
  id: string;
  dealer_id: string;
  title: string;
  price: number | null;
  created_at: string;
};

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
  input: { email: string; name: string; password: string },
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
    password_iterations: stored.iterations,
    created_at: new Date().toISOString(),
  };

  await db
    .prepare(
      "INSERT INTO dealers (id, email, name, slug, password_hash, password_salt, password_iterations, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(row.id, row.email, row.name, row.slug, row.password_hash, row.password_salt, row.password_iterations, row.created_at)
    .run();

  return publicDealer(row);
}

export async function findDealerByEmail(db: D1Database, email: string): Promise<DealerRow | null> {
  return (await db.prepare("SELECT * FROM dealers WHERE email = ?").bind(email).first<DealerRow>()) ?? null;
}

export function storedPassword(row: DealerRow): StoredPassword {
  return { hash: row.password_hash, salt: row.password_salt, iterations: row.password_iterations };
}

export async function createSession(db: D1Database, dealerId: string): Promise<{ token: string; maxAge: number }> {
  const token = newSessionToken();
  const id = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db
    .prepare("INSERT INTO sessions (id, dealer_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
    .bind(id, dealerId, now.toISOString(), expires.toISOString())
    .run();
  return { token, maxAge: SESSION_DAYS * 24 * 60 * 60 };
}

/** Resolves a session token to the dealer it belongs to, or null when expired/unknown. */
export async function sessionDealer(db: D1Database, token: string): Promise<Dealer | null> {
  const id = await sha256Hex(token);
  const row = await db
    .prepare(
      "SELECT d.id, d.email, d.name, d.slug FROM sessions s JOIN dealers d ON d.id = s.dealer_id WHERE s.id = ? AND s.expires_at > ?",
    )
    .bind(id, new Date().toISOString())
    .first<Dealer>();
  return row ?? null;
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  const id = await sha256Hex(token);
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
}

/** Cars belonging to one dealer. Every read is filtered by dealer_id. */
export async function listCars(db: D1Database, dealerId: string): Promise<CarRow[]> {
  const { results } = await db
    .prepare("SELECT id, dealer_id, title, price, created_at FROM cars WHERE dealer_id = ? ORDER BY created_at DESC")
    .bind(dealerId)
    .all<CarRow>();
  return results ?? [];
}
