// Veyera dealer platform - phase 1 API (Cloudflare Worker, D1).
// Step 1 covers dealer signup/login, server-side sessions, and tenant isolation:
// every dealer-scoped read is filtered by the dealer id taken from the session,
// never from anything the client sends.

import { clearCookie, cookies, HttpError, json, readJson, setCookie, unauthorized } from "./http";
import { SESSION_COOKIE, verifyPassword } from "./auth";
import {
  Conflict,
  MAX_PHOTOS_PER_CAR,
  MAX_PHOTO_BYTES,
  addPhoto,
  countPhotos,
  createCar,
  createDealer,
  createSession,
  deleteCar,
  deletePhoto,
  deleteSession,
  findDealerByEmail,
  findDealerBySlug,
  getCar,
  getPhoto,
  listPublishedCars,
  photoIdsByCar,
  listCars,
  listPhotos,
  sessionDealer,
  storedPassword,
  updateCar,
  type Dealer,
} from "./db";
import { carFields, dealerName, email as readEmail, password as readPassword, photoContentType } from "./validate";
import { showroomHtml, type PageCar } from "./page";

export interface Env {
  DB: D1Database;
  SECURE_COOKIES?: string;
}

type Ctx = { req: Request; env: Env; url: URL; params: Record<string, string> };

async function signup({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  const dealer = await createDealer(env.DB, {
    email: readEmail(body),
    name: dealerName(body),
    password: readPassword(body),
  });
  const session = await createSession(env.DB, dealer.id);
  return json({ dealer }, 201, { "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, env.SECURE_COOKIES !== "0") });
}

async function login({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  const email = readEmail(body);
  const password = readPassword(body);
  const row = await findDealerByEmail(env.DB, email);
  const ok = row ? await verifyPassword(password, storedPassword(row)) : false;
  if (!row || !ok) return json({ error: "email or password is wrong" }, 401);
  const session = await createSession(env.DB, row.id);
  return json(
    { dealer: { id: row.id, email: row.email, name: row.name, slug: row.slug } },
    200,
    { "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, env.SECURE_COOKIES !== "0") },
  );
}

async function logout({ req, env }: Ctx): Promise<Response> {
  const token = cookies(req)[SESSION_COOKIE];
  if (token) await deleteSession(env.DB, token);
  return json({ ok: true }, 200, { "set-cookie": clearCookie(SESSION_COOKIE, env.SECURE_COOKIES !== "0") });
}

async function me({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  return json({ dealer });
}

async function myCars({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  return json({ dealer: dealer.slug, cars: await listCars(env.DB, dealer.id) });
}

async function createCarRoute({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const car = await createCar(env.DB, dealer.id, carFields(body, "create") as never);
  return json({ car }, 201);
}

async function getCarRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const car = await getCar(env.DB, dealer.id, params.id);
  if (!car) return json({ error: "car not found" }, 404);
  return json({ car, photos: await listPhotos(env.DB, dealer.id, car.id) });
}

async function updateCarRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const patch = carFields(body, "patch");
  if (!Object.keys(patch).length) throw new HttpError(400, "nothing to update");
  const car = await updateCar(env.DB, dealer.id, params.id, patch);
  if (!car) return json({ error: "car not found" }, 404);
  return json({ car });
}

async function deleteCarRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const ok = await deleteCar(env.DB, dealer.id, params.id);
  if (!ok) return json({ error: "car not found" }, 404);
  return json({ ok: true });
}

async function uploadPhoto({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const car = await getCar(env.DB, dealer.id, params.id);
  if (!car) return json({ error: "car not found" }, 404);
  const contentType = photoContentType(req.headers.get("content-type"));
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_PHOTO_BYTES) throw new HttpError(413, "photo is too large");
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength === 0) throw new HttpError(400, "photo is empty");
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new HttpError(413, "photo is too large");
  if ((await countPhotos(env.DB, car.id)) >= MAX_PHOTOS_PER_CAR) {
    throw new HttpError(409, `a car can have at most ${MAX_PHOTOS_PER_CAR} photos`);
  }
  const photo = await addPhoto(env.DB, dealer.id, car.id, contentType, bytes);
  return json({ photo, url: `/media/${photo.id}` }, 201);
}

async function deletePhotoRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const ok = await deletePhoto(env.DB, dealer.id, params.id, params.photoId);
  if (!ok) return json({ error: "photo not found" }, 404);
  return json({ ok: true });
}

/** Public bytes for one photo. Ids are random, so they cannot be walked. */
async function servePhoto({ env, params }: Ctx): Promise<Response> {
  const photo = await getPhoto(env.DB, params.photoId);
  if (!photo) return json({ error: "not found" }, 404);
  return new Response(photo.bytes, {
    status: 200,
    headers: {
      "content-type": photo.content_type,
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}

/** Shapes one dealer's published cars for the public page and the public API. */
async function publicCars(env: Env, dealerId: string): Promise<PageCar[]> {
  const [cars, photos] = await Promise.all([listPublishedCars(env.DB, dealerId), photoIdsByCar(env.DB, dealerId)]);
  return cars.map((car) => ({
    id: car.id,
    title: car.title,
    price: car.price,
    year: car.year,
    make: car.make,
    model: car.model,
    mileage: car.mileage,
    notes: car.notes,
    photos: (photos.get(car.id) ?? []).map((id) => `/media/${id}`),
  }));
}

async function publicDealer({ env, params }: Ctx): Promise<Response> {
  const dealer = await findDealerBySlug(env.DB, params.slug);
  if (!dealer) return json({ error: "dealer not found" }, 404);
  return json({ dealer: { name: dealer.name, slug: dealer.slug }, cars: await publicCars(env, dealer.id) });
}

const HTML = { "content-type": "text/html; charset=utf-8" };

function notFoundPage(): string {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>الصفحة مش موجودة</title>
<style>:root{--bg:#0d0f10;--text:#f1f3f4;--muted:#9aa0a6}body{margin:0;background:var(--bg);color:var(--text);
font:400 16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}
p{color:var(--muted)}</style></head><body><div><h1>الصفحة مش موجودة</h1><p>مفيش معرض بالاسم ده.</p></div></body></html>`;
}

/** The dealer's public showroom page: /d/<slug>. */
async function showroom({ env, params }: Ctx): Promise<Response> {
  const dealer = await findDealerBySlug(env.DB, params.slug);
  if (!dealer) return new Response(notFoundPage(), { status: 404, headers: HTML });
  const cars = await publicCars(env, dealer.id);
  return new Response(showroomHtml({ name: dealer.name, slug: dealer.slug }, cars), {
    headers: { ...HTML, "cache-control": "public, max-age=60" },
  });
}

async function health({ env }: Ctx): Promise<Response> {
  // Read-only probe: which of the tables this build needs already exist in D1.
  let tables: string[] = [];
  let dbOk = true;
  try {
    const res = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('dealers','sessions','cars') ORDER BY name",
    ).all<{ name: string }>();
    tables = (res.results ?? []).map((r) => r.name);
  } catch {
    dbOk = false;
  }
  return json({ ok: true, db: dbOk, tables });
}

async function currentDealer(req: Request, env: Env): Promise<Dealer | null> {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token) return null;
  return sessionDealer(env.DB, token);
}

const routes: Array<[string, string, (ctx: Ctx) => Promise<Response>]> = [
  ["GET", "/api/health", health],
  ["POST", "/api/auth/signup", signup],
  ["POST", "/api/auth/login", login],
  ["POST", "/api/auth/logout", logout],
  ["GET", "/api/me", me],
  ["GET", "/api/dealer/cars", myCars],
  ["POST", "/api/dealer/cars", createCarRoute],
  ["GET", "/api/dealer/cars/:id", getCarRoute],
  ["PATCH", "/api/dealer/cars/:id", updateCarRoute],
  ["DELETE", "/api/dealer/cars/:id", deleteCarRoute],
  ["POST", "/api/dealer/cars/:id/photos", uploadPhoto],
  ["DELETE", "/api/dealer/cars/:id/photos/:photoId", deletePhotoRoute],
  ["GET", "/media/:photoId", servePhoto],
  ["GET", "/api/public/dealer/:slug", publicDealer],
  ["GET", "/d/:slug", showroom],
];

/** Matches one route pattern against the request path, returning its params. */
function matchRoute(pattern: string, path: string): Record<string, string> | null {
  const want = pattern.split("/");
  const got = path.split("/");
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(":")) {
      if (!got[i]) return null;
      params[want[i].slice(1)] = decodeURIComponent(got[i]);
    } else if (want[i] !== got[i]) {
      return null;
    }
  }
  return params;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      for (const [method, route, handler] of routes) {
        if (method !== req.method) continue;
        const params = matchRoute(route, path);
        if (params) return await handler({ req, env, url, params });
      }
      return json({ error: "not found" }, 404);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      if (err instanceof Conflict) return json({ error: err.message }, 409);
      console.error("unhandled", err);
      return json({ error: "server error" }, 500);
    }
  },
};
