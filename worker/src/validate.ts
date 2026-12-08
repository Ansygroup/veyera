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

const ARABIC_LATIN: Record<string, string> = {
  "ا": "a", "أ": "a", "إ": "e", "آ": "aa", "ى": "a", "ئ": "e", "ؤ": "o",
  "ب": "b", "ت": "t", "ث": "th", "ج": "g", "ح": "h", "خ": "kh", "د": "d",
  "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "sh", "ص": "s", "ض": "d",
  "ط": "t", "ظ": "z", "ع": "a", "غ": "gh", "ف": "f", "ق": "k", "ك": "k",
  "ل": "l", "م": "m", "ن": "n", "ه": "h", "ة": "a", "و": "w", "ي": "y",
  "ء": "", "ـ": "",
};

/** A showroom's address on the web, made from its own name: Arabic is written
 *  out in Latin letters so "معرض النيل" becomes "maard-alnyl" rather than a
 *  row of dashes or a number. */
export function slugify(name: string): string {
  const latin = name
    .toLowerCase()
    .replace(/[\u0621-\u064A]/g, (ch) => ARABIC_LATIN[ch] ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return latin || "showroom";
}

const AVAILABILITY = ["available", "reserved", "sold"] as const;
export type Availability = (typeof AVAILABILITY)[number];

export type CarPatch = Partial<{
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
}>;

/** Optional text: missing or null becomes null, so a blank field clears the column. */
export function optionalString(body: Record<string, unknown>, key: string, max: number): string | null {
  const raw = body[key];
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "string") throw new HttpError(400, `${key} must be text`);
  const value = raw.trim();
  if (value.length > max) throw new HttpError(400, `${key} is too long`);
  return value;
}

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
 * Reads the car fields the showroom dashboard sends (the shape in
 * src/lib/dealerApi.ts). On create every field is read and the car is
 * published; on update only the fields present are touched, so a patch never
 * blanks a column it did not mention. The client's `status` is availability
 * (available / reserved / sold), not the draft/published column.
 */
export function carFields(body: Record<string, unknown>, mode: "create" | "patch"): CarPatch {
  const out: CarPatch = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const required = mode === "create";

  if (required || has("make")) {
    const make = asString(body, "make", 60);
    if (make.length < 1) throw new HttpError(400, "make is too short");
    out.make = make;
  }
  if (required || has("model")) out.model = asString(body, "model", 60);
  if (required || has("year")) {
    const year = optionalInt(body, "year", 1900, 2100);
    if (year === null) throw new HttpError(400, "year is required");
    out.year = year;
  }
  if (required || has("price")) {
    const price = optionalInt(body, "price", 0, 1_000_000_000);
    if (price === null) throw new HttpError(400, "price is required");
    out.price = price;
  }
  if (required || has("mileage")) out.mileage = optionalInt(body, "mileage", 0, 3_000_000);
  if (required || has("description")) out.description = optionalText(body, "description", 2000);
  if (required || has("fuel")) out.fuel = optionalText(body, "fuel", 40);
  if (required || has("gearbox")) out.gearbox = optionalText(body, "gearbox", 40);
  if (required || has("car_condition")) out.car_condition = optionalText(body, "car_condition", 40);
  if (required || has("body")) out.body = optionalText(body, "body", 40);
  if (required || has("color")) out.color = optionalText(body, "color", 40);
  if (required || has("status")) {
    const raw = has("status") ? body.status : "available";
    if (typeof raw !== "string" || !(AVAILABILITY as readonly string[]).includes(raw)) {
      throw new HttpError(400, "status must be available, reserved or sold");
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
