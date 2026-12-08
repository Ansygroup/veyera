// Password hashing and session tokens. WebCrypto only, so the same code runs in
// Cloudflare Workers and in Node's test runner.

export const SESSION_COOKIE = "veyera_session";
export const SESSION_DAYS = 30;
export const PBKDF2_ITERATIONS = 100_000;
const KEY_BYTES = 32;

const enc = new TextEncoder();

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(value: string): Uint8Array {
  const s = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

export type StoredPassword = { hash: string; salt: string; iterations: number };

export async function hashPassword(password: string): Promise<StoredPassword> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(password, salt, PBKDF2_ITERATIONS);
  return { hash: b64url(bits), salt: b64url(salt), iterations: PBKDF2_ITERATIONS };
}

export async function verifyPassword(password: string, stored: StoredPassword): Promise<boolean> {
  const bits = await derive(password, fromB64url(stored.salt), stored.iterations);
  const expected = fromB64url(stored.hash);
  if (bits.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < bits.length; i++) diff |= bits[i] ^ expected[i];
  return diff === 0;
}

/** Opaque session token handed to the browser. Only its hash is stored. */
export function newSessionToken(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function newId(prefix: string): string {
  return `${prefix}_${b64url(crypto.getRandomValues(new Uint8Array(12)))}`;
}
