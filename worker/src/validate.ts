import { HttpError } from "./http";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function asString(body: Record<string, unknown>, key: string, max: number): string {
  const raw = body[key];
  if (typeof raw !== "string") throw new HttpError(400, `${key} must be text`);
  const value = raw.trim();
  if (!value) throw new HttpError(400, `${key} is required`);
  if (value.length > max) throw new HttpError(400, `${key} is too long`);
  return value;
}

export function email(body: Record<string, unknown>): string {
  const value = asString(body, "email", 254).toLowerCase();
  if (!EMAIL.test(value)) throw new HttpError(400, "email is not valid");
  return value;
}

export function password(body: Record<string, unknown>): string {
  const raw = body.password;
  if (typeof raw !== "string") throw new HttpError(400, "password must be text");
  if (raw.length < 8) throw new HttpError(400, "password must be at least 8 characters");
  if (raw.length > 200) throw new HttpError(400, "password is too long");
  return raw;
}

export function dealerName(body: Record<string, unknown>): string {
  const value = asString(body, "name", 80);
  if (value.length < 2) throw new HttpError(400, "name is too short");
  return value;
}

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "dealer";
}

const CAR_STATUS = ["draft", "published"] as const;
export type CarStatus = (typeof CAR_STATUS)[number];

export type CarPatch = Partial<{
  title: string;
  price: number | null;
  year: number | null;
  make: string;
  model: string;
  mileage: number | null;
  notes: string;
  status: string;
}>;

function optionalInt(body: Record<string, unknown>, key: string, min: number, max: number): number | null {
  const raw = body[key];
  if (raw === null || raw === undefined || raw === "") return null;
  const value = typeof raw === "string" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isInteger(value)) throw new HttpError(400, `${key} must be a whole number`);
  if (value < min || value > max) throw new HttpError(400, `${key} is out of range`);
  return value;
}

function optionalText(body: Record<string, unknown>, key: string, max: number): string {
  const raw = body[key];
  if (raw === null || raw === undefined) return "";
  if (typeof raw !== "string") throw new HttpError(400, `${key} must be text`);
  const value = raw.trim();
  if (value.length > max) throw new HttpError(400, `${key} is too long`);
  return value;
}

/**
 * Reads the car fields a dealer sent. On create every field is read and defaults
 * are filled in; on update only the fields actually present are touched, so a
 * patch never blanks a column it did not mention.
 */
export function carFields(body: Record<string, unknown>, mode: "create" | "patch"): CarPatch {
  const out: CarPatch = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (mode === "create" || has("title")) {
    const title = asString(body, "title", 120);
    if (title.length < 2) throw new HttpError(400, "title is too short");
    out.title = title;
  }
  if (mode === "create" || has("price")) out.price = optionalInt(body, "price", 0, 100_000_000);
  if (mode === "create" || has("year")) out.year = optionalInt(body, "year", 1900, 2100);
  if (mode === "create" || has("make")) out.make = optionalText(body, "make", 60);
  if (mode === "create" || has("model")) out.model = optionalText(body, "model", 60);
  if (mode === "create" || has("mileage")) out.mileage = optionalInt(body, "mileage", 0, 3_000_000);
  if (mode === "create" || has("notes")) out.notes = optionalText(body, "notes", 2000);
  if (mode === "create" || has("status")) {
    const raw = has("status") ? body.status : "draft";
    if (typeof raw !== "string" || !(CAR_STATUS as readonly string[]).includes(raw)) {
      throw new HttpError(400, "status must be draft or published");
    }
    out.status = raw;
  }
  return out;
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function photoContentType(raw: string | null): string {
  const value = (raw ?? "").split(";")[0].trim().toLowerCase();
  if (!(PHOTO_TYPES as readonly string[]).includes(value)) {
    throw new HttpError(415, "photo must be jpeg, png or webp");
  }
  return value;
}
