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
