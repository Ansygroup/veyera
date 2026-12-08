// Veyera API (Cloudflare Worker + D1).
//
// This is the JSON backend the Veyera template talks to: every call in
// src/lib/dealerApi.ts has a route here, with the same shapes. The template
// build itself is served as static assets by the same Worker; nothing on this
// side renders HTML any more.
//
// Tenant isolation: a dealer-scoped read takes the dealer id from the session
// cookie, never from anything the client sends.

import { clearCookie, cookies, HttpError, json, readJson, setCookie, unauthorized } from "./http";
import { SESSION_COOKIE, hashPassword, verifyPassword } from "./auth";
import {
  Conflict,
  MAX_PHOTOS_PER_CAR,
  MAX_PHOTO_BYTES,
  addLead,
  carTitle,
  addPhoto,
  clearLogo,
  countPhotos,
  createCar,
  ensureConditionColumn,
  ensureDefaultLangColumn,
  createDealer,
  createSession,
  deleteCar,
  deletePhoto,
  deleteSession,
  findDealerByEmail,
  findPhotoCar,
  getPhoto,
  getPublicCar,
  leadsForApi,
  listCars,
  listPublishedCars,
  logoOf,
  photoIdsByCar,
  photoIdsFor,
  profileById,
  profileBySlug,
  setGeo,
  setLogo,
  sessionDealer,
  setSlug,
  storedPassword,
  deleteDealerAccount,
  updateBrand,
  updateCar,
  type CarRow,
  type Dealer,
  type DealerProfile,
} from "./db";
import { carFields, dealerName, email as readEmail, optionalString, password as readPassword, photoContentType } from "./validate";
import { CHAT_MODEL, MAX_TURNS, filterAnswer, guardClaims, pickCarId, readTurns, stripMarker, systemPrompt, takeModelCall, type ChatCar } from "./chat";

export interface Env {
  DB: D1Database;
  /** The template build, uploaded with the Worker. */
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  SECURE_COOKIES?: string;
  /** Shared invite code a dealer needs to open an account. Unset means signup is closed. */
  SIGNUP_CODE?: string;
  /** Workers AI: the showroom assistant. Absent in tests, which fall back to the filter. */
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };
  /** Swap-in for the geocoder so tests never touch the network. */
  GEOCODE_FETCH?: typeof fetch;
  /** Comma-separated egress IPs we browse from; a visit from one of them is internal. */
  INTERNAL_IPS?: string;
  /** Salt for the visit IP hash. Changing it makes old hashes uncomparable. */
  VISIT_SALT?: string;
  /** When set, /api/public/visits only answers with this key. */
  VISITS_KEY?: string;
}

type Ctx = { req: Request; env: Env; url: URL; params: Record<string, string> };

const secure = (env: Env) => env.SECURE_COOKIES !== "0";

async function currentDealer(req: Request, env: Env): Promise<Dealer | null> {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token) return null;
  return sessionDealer(env.DB, token);
}

async function currentProfile(req: Request, env: Env): Promise<DealerProfile | null> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return null;
  return profileById(env.DB, dealer.id);
}

// ---------------------------------------------------------------- shapes

/** The dealer as the template's `Dealer` type expects it, plus the showroom's brand fields. */
function dealerJson(profile: DealerProfile) {
  return {
    id: profile.id,
    slug: profile.slug,
    name: profile.name,
    city: profile.city ?? "",
    email: profile.email,
    phone: profile.phone ?? "",
    whatsapp: profile.whatsapp ?? "",
    currency: profile.currency || "EGP",
    brand_color: profile.brand_color,
    address: profile.address,
    hours: profile.hours,
    about: profile.about,
    map_url: profile.map_url,
    lat: profile.geo_lat,
    lon: profile.geo_lon,
    default_lang: profile.default_lang === "ar" ? "ar" : "en",
    logo_url: profile.logo_type ? `/api/public/dealer/${profile.slug}/logo` : null,
  };
}

/** The car as the template's `DealerCar` type expects it. */
function carJson(car: CarRow, photoIds: string[] = []) {
  return {
    id: car.id,
    make: car.make,
    model: car.model,
    year: car.year ?? 0,
    price: car.price ?? 0,
    mileage: car.mileage ?? 0,
    fuel: car.fuel ?? "",
    gearbox: car.gearbox ?? "",
    body: car.body ?? "",
    color: car.color ?? "",
    car_condition: car.car_condition ?? "",
    description: car.description || car.notes || "",
    status: ["available", "reserved", "sold"].includes(car.status) ? car.status : "available",
    created_at: car.created_at,
    updated_at: car.updated_at,
    images: photoIds.map((id) => ({ id, url: `/media/${id}` })),
  };
}

async function carsWithPhotos(env: Env, dealerId: string, cars: CarRow[]) {
  const photos = await photoIdsByCar(env.DB, dealerId);
  return cars.map((car) => carJson(car, photos.get(car.id) ?? []));
}

function leadJson(row: {
  id: string;
  phone: string;
  message: string | null;
  created_at: string;
  car_id: string | null;
  seen_at: string | null;
  name: string;
  make?: string | null;
  model?: string | null;
  year?: number | null;
}) {
  return {
    id: row.id,
    phone: row.phone,
    message: row.message,
    created_at: row.created_at,
    car_id: row.car_id,
    status: row.seen_at ? "seen" : "new",
    notes: null,
    next_follow_up_at: null,
    customer_id: null,
    customer_name: row.name,
    make: row.make ?? null,
    model: row.model ?? null,
    year: row.year ?? null,
  };
}

// ---------------------------------------------------------------- auth

function signupCodeOk(env: Env, given: unknown): boolean {
  const code = env.SIGNUP_CODE;
  return !!code && typeof given === "string" && given.trim() === code;
}

/** A dealer's showroom opens in the language of the country they signed up in.
 *  Egypt is the only market the invite flow has opened so far, so an Egyptian
 *  number opens Arabic and every other number opens English. */
function langForPhone(phone: string): "ar" | "en" {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "en";
  const international = digits.startsWith("00") ? digits.slice(2) : digits.startsWith("0") ? `20${digits.replace(/^0+/, "")}` : digits;
  return international.startsWith("20") ? "ar" : "en";
}

async function register({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  if (!signupCodeOk(env, body.code)) {
    return json({ error: "invite", message: "كود الدعوة غلط أو مش موجود" }, 403);
  }
  const name = dealerName(body);
  const email = readEmail(body);
  const pass = readPassword(body);
  const city = optionalString(body, "city", 80) ?? "";
  const phone = optionalString(body, "phone", 30) ?? "";
  const whatsapp = optionalString(body, "whatsapp", 30) ?? "";
  try {
    const dealer = await createDealer(env.DB, {
      email,
      name,
      password: pass,
      city,
      phone,
      whatsapp,
      default_lang: langForPhone(phone || whatsapp),
    });
    const session = await createSession(env.DB, dealer.id);
    const profile = await profileById(env.DB, dealer.id);
    return json({ dealer: profile ? dealerJson(profile) : dealer }, 201, {
      "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, secure(env)),
    });
  } catch (err) {
    if (err instanceof Conflict) return json({ error: "email_taken", message: "الإيميل ده مسجل قبل كده" }, 409);
    throw err;
  }
}

async function login({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  const email = readEmail(body);
  const pass = readPassword(body);
  const row = await findDealerByEmail(env.DB, email);
  const ok = row ? await verifyPassword(pass, storedPassword(row)) : false;
  if (!row || !ok) return json({ error: "bad_login", message: "الإيميل أو الباسورد غلط" }, 401);
  const session = await createSession(env.DB, row.id);
  const profile = await profileById(env.DB, row.id);
  return json({ dealer: profile ? dealerJson(profile) : { id: row.id, slug: row.slug, name: row.name, email: row.email } }, 200, {
    "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, secure(env)),
  });
}

async function logout({ req, env }: Ctx): Promise<Response> {
  const token = cookies(req)[SESSION_COOKIE];
  if (token) await deleteSession(env.DB, token);
  return json({ ok: true }, 200, { "set-cookie": clearCookie(SESSION_COOKIE, secure(env)) });
}

async function me({ req, env }: Ctx): Promise<Response> {
  const profile = await currentProfile(req, env);
  if (!profile) return unauthorized();
  return json({ dealer: dealerJson(profile) });
}

/** A dealer closing their own account. The password is asked for again because
 *  this takes the showroom, its cars, its photos and its leads with it. */
async function deleteAccount({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const pass = readPassword(body);
  const row = await findDealerByEmail(env.DB, dealer.email);
  const ok = row ? await verifyPassword(pass, storedPassword(row)) : false;
  if (!row || !ok) return json({ error: "bad_login", message: "الباسورد غلط" }, 401);
  await deleteDealerAccount(env.DB, dealer.id);
  return json({ ok: true }, 200, { "set-cookie": clearCookie(SESSION_COOKIE, secure(env)) });
}

// ---------------------------------------------------------------- cars

async function myCars({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  return json({ cars: await carsWithPhotos(env, dealer.id, await listCars(env.DB, dealer.id)) });
}

async function createCarRoute({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const car = await createCar(env.DB, dealer.id, carFields(body, "create") as never);
  return json({ car: carJson(car) }, 201);
}

async function updateCarRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const patch = carFields(body, "patch");
  if (!Object.keys(patch).length) throw new HttpError(400, "nothing to update");
  const car = await updateCar(env.DB, dealer.id, params.id, patch);
  if (!car) return json({ error: "not_found", message: "العربية مش موجودة" }, 404);
  return json({ car: carJson(car, await photoIdsFor(env.DB, car.id)) });
}

async function deleteCarRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const ok = await deleteCar(env.DB, dealer.id, params.id);
  if (!ok) return json({ error: "not_found", message: "العربية مش موجودة" }, 404);
  return json({ ok: true });
}

async function uploadImages({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const car = (await listCars(env.DB, dealer.id)).find((c) => c.id === params.id) ?? null;
  if (!car) return json({ error: "not_found", message: "العربية مش موجودة" }, 404);
  const form = await req.formData();
  const files = form.getAll("images").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  if (!files.length) throw new HttpError(400, "no photos were sent");
  const added: { id: string; url: string }[] = [];
  for (const file of files) {
    if ((await countPhotos(env.DB, car.id)) >= MAX_PHOTOS_PER_CAR) {
      throw new HttpError(409, `a car can have at most ${MAX_PHOTOS_PER_CAR} photos`);
    }
    if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, "photo is too large");
    const type = photoContentType(file.type);
    const photo = await addPhoto(env.DB, dealer.id, car.id, type, new Uint8Array(await file.arrayBuffer()));
    added.push({ id: photo.id, url: `/media/${photo.id}` });
  }
  return json({ images: added }, 201);
}

async function deleteImageRoute({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const photo = await findPhotoCar(env.DB, dealer.id, params.id);
  if (!photo) return json({ error: "not_found", message: "الصورة مش موجودة" }, 404);
  await deletePhoto(env.DB, dealer.id, photo.car_id, params.id);
  return json({ ok: true });
}

async function importCars({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const rows = Array.isArray(body.rows) ? (body.rows as Record<string, unknown>[]) : null;
  if (!rows) throw new HttpError(400, "rows must be a list");
  let inserted = 0;
  const skipped: { line: number; reason: string }[] = [];
  for (let i = 0; i < rows.length; i++) {
    try {
      await createCar(env.DB, dealer.id, carFields(rows[i], "create") as never);
      inserted += 1;
    } catch (err) {
      skipped.push({ line: i + 1, reason: err instanceof Error ? err.message : "could not add this car" });
    }
  }
  return json({ inserted, skipped });
}

async function myLeads({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const rows = await leadsForApi(env.DB, dealer.id);
  return json({ leads: rows.map(leadJson) });
}

// ---------------------------------------------------------------- brand

const HEX = /^#[0-9a-fA-F]{6}$/;

async function saveBrand({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const body = await readJson(req);
  const color = (optionalString(body, "brand_color", 7) ?? "").trim();
  if (color && !HEX.test(color)) throw new HttpError(400, "brand_color must look like #d4f03a");
  const mapUrl = (optionalString(body, "map_url", 400) ?? "").trim();
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) throw new HttpError(400, "map_url must start with http");
  const whatsapp = (optionalString(body, "whatsapp", 30) ?? "").trim();
  if (whatsapp && !/^[+\d][\d\s-]{5,19}$/.test(whatsapp)) throw new HttpError(400, "whatsapp is not a phone number");
  const address = optionalString(body, "address", 200) ?? "";
  const wantedLang = (optionalString(body, "default_lang", 2) ?? "").trim();
  if (wantedLang && wantedLang !== "ar" && wantedLang !== "en") {
    throw new HttpError(400, "default_lang must be ar or en");
  }

  const before = await profileById(env.DB, dealer.id);
  const name = (optionalString(body, "name", 80) ?? "").trim();
  if (name && name.length < 2) throw new HttpError(400, "name is too short");
  const city = (optionalString(body, "city", 80) ?? "").trim();
  const wantedSlug = (optionalString(body, "slug", 60) ?? "").trim();
  if (wantedSlug) {
    try {
      await setSlug(env.DB, dealer.id, wantedSlug);
    } catch (err) {
      if (err instanceof Conflict) return json({ error: "slug_taken", message: "اللينك ده محجوز لمعرض تاني" }, 409);
      throw err;
    }
  }
  await updateBrand(env.DB, dealer.id, {
    name: name || before?.name || "",
    city,
    brand_color: color || null,
    address: address || null,
    map_url: mapUrl || null,
    whatsapp: whatsapp || null,
    hours: optionalString(body, "hours", 200) || null,
    about: optionalString(body, "about", 600) || null,
    default_lang: wantedLang || before?.default_lang || null,
  });
  if (address && (!before?.geo_lat || before.geo_query !== address)) {
    const point = await geocode(env, address);
    await setGeo(env.DB, dealer.id, point?.lat ?? null, point?.lon ?? null, point ? address : null);
  } else if (!address) {
    await setGeo(env.DB, dealer.id, null, null, null);
  }
  const after = await profileById(env.DB, dealer.id);
  return json({ dealer: after ? dealerJson(after) : null });
}

const MAX_LOGO_BYTES = 400_000;

async function saveLogo({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  const form = await req.formData();
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "choose a logo image first");
  if (file.size > MAX_LOGO_BYTES) throw new HttpError(413, "the logo is larger than 400 KB");
  const type = photoContentType(file.type);
  await setLogo(env.DB, dealer.id, type, new Uint8Array(await file.arrayBuffer()));
  const profile = await profileById(env.DB, dealer.id);
  return json({ dealer: profile ? dealerJson(profile) : null });
}

async function removeLogo({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return unauthorized();
  await clearLogo(env.DB, dealer.id);
  const profile = await profileById(env.DB, dealer.id);
  return json({ dealer: profile ? dealerJson(profile) : null });
}

/** Address → coordinates, cached on the dealer row so this runs once per address. */
async function geocode(env: Env, address: string): Promise<{ lat: number; lon: number } | null> {
  const doFetch = env.GEOCODE_FETCH ?? fetch;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
  try {
    const res = await doFetch(url, {
      headers: { "user-agent": "VeyeraDealerPlatform/1.0 (dealer showroom map)", accept: "application/json" },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as { lat?: string; lon?: string }[];
    const first = Array.isArray(rows) ? rows[0] : null;
    const lat = Number(first?.lat);
    const lon = Number(first?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- public

async function publicDealer({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return json({ error: "not_found", message: "مفيش معرض بالاسم ده" }, 404);
  const cars = await listPublishedCars(env.DB, profile.id);
  return json({ dealer: dealerJson(profile), cars: await carsWithPhotos(env, profile.id, cars) });
}

async function publicCar({ env, params }: Ctx): Promise<Response> {
  const found = await getPublicCar(env.DB, params.id);
  if (!found) return json({ error: "not_found", message: "العربية دي مش موجودة" }, 404);
  return json({ car: carJson(found.car, await photoIdsFor(env.DB, found.car.id)), dealer: dealerJson(found.dealer) });
}

async function publicLogo({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return json({ error: "not_found" }, 404);
  const logo = await logoOf(env.DB, profile.id);
  if (!logo) return json({ error: "not_found" }, 404);
  const bytes =
    logo.logo_bytes instanceof ArrayBuffer ? new Uint8Array(logo.logo_bytes) : Uint8Array.from(logo.logo_bytes as number[]);
  return new Response(bytes, { headers: { "content-type": logo.logo_type, "cache-control": "public, max-age=300" } });
}

async function publicLead({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  const carId = optionalString(body, "car_id", 60);
  const name = optionalString(body, "name", 80) ?? "";
  const phone = optionalString(body, "phone", 30) ?? "";
  const message = optionalString(body, "message", 600);
  if (phone.replace(/\D/g, "").length < 7) throw new HttpError(400, "phone is not a number");
  const found = carId ? await getPublicCar(env.DB, carId) : null;
  if (!found) throw new HttpError(404, "car not found");
  const lead = await addLead(env.DB, found.dealer.id, {
    name: name || phone,
    phone,
    carId: found.car.id,
    carTitle: carTitle(found.car),
    message: message || null,
  });
  return json({ ok: true, lead_id: lead.id, dealer: { name: found.dealer.name, slug: found.dealer.slug } }, 201);
}

/** The showroom assistant: a conversation over that showroom's stock only. */
async function publicChat({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  const slug = optionalString(body, "slug", 80) ?? "";
  const profile = await profileBySlug(env.DB, slug);
  if (!profile) return json({ error: "not_found", message: "مفيش معرض بالاسم ده" }, 404);

  const rows = await listPublishedCars(env.DB, profile.id);
  const cars: ChatCar[] = rows.slice(0, 60).map((c) => ({
    id: c.id,
    title: c.title,
    price: Number(c.price),
    mileage: Number(c.mileage ?? 0),
    year: c.year ?? null,
    fuel: c.fuel ?? "",
    gearbox: c.gearbox ?? "",
    body: c.body ?? "",
    color: c.color ?? "",
    car_condition: c.car_condition ?? "",
    description: (c.description ?? "").slice(0, 240),
  }));

  const turns = readTurns(body.messages);
  const lastUser = [...turns].reverse().find((t) => t.role === "user");
  if (!lastUser) return json({ error: "bad_request", message: "مفيش رسالة" }, 400);

  let reply = "";
  let carId: string | null = null;
  let engine: "model" | "filter" = "filter";

  if (env.AI && turns.length <= MAX_TURNS && (await takeModelCall(env.DB, profile.id))) {
    try {
      const result = (await env.AI.run(CHAT_MODEL, {
        messages: [{ role: "system", content: systemPrompt(profile.name, cars) }, ...turns],
        max_tokens: 320,
        temperature: 0.4,
      })) as { response?: string };
      const raw = (result?.response ?? "").trim();
      if (raw) {
        carId = pickCarId(raw, cars);
        reply = stripMarker(raw);
        engine = "model";
      }
    } catch (err) {
      console.error("chat model failed", err);
    }
  }

  if (!reply) {
    const fallback = filterAnswer(cars, turns, profile.currency || "EGP");
    reply = fallback.reply;
    carId = carId ?? fallback.carId;
  }

  const car = carId ? cars.find((c) => c.id === carId) ?? null : null;
  if (engine === "model") reply = guardClaims(reply, car);
  return json({
    reply,
    engine,
    car: car
      ? { id: car.id, title: car.title, price: car.price, mileage: car.mileage, fuel: car.fuel, gearbox: car.gearbox }
      : null,
    can_model: turns.length < MAX_TURNS,
  });
}

/** Public photo bytes. Ids are random, so they cannot be walked. */
async function servePhoto({ env, params }: Ctx): Promise<Response> {
  const photo = await getPhoto(env.DB, params.photoId);
  if (!photo) return json({ error: "not_found" }, 404);
  return new Response(photo.bytes, {
    headers: { "content-type": photo.content_type, "cache-control": "public, max-age=31536000, immutable" },
  });
}

async function health({ env }: Ctx): Promise<Response> {
  const row = await env.DB.prepare("SELECT count(*) AS n FROM dealers").first<{ n: number }>();
  return json({ ok: true, dealers: Number(row?.n ?? 0) });
}

// ---------------------------------------------------------------- view counts

const VIEWS_DDL =
  "CREATE TABLE IF NOT EXISTS showroom_views (slug TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)";

// One row per preview page load, so internal checks can be told apart from a
// dealer actually opening the link. The counter above stays the public number.
const VISITS_DDL = [
  "CREATE TABLE IF NOT EXISTS preview_visits (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, slug TEXT NOT NULL, country TEXT, ip_hash TEXT, ua TEXT, referer TEXT, bot_score INTEGER, is_internal INTEGER NOT NULL DEFAULT 0)",
  "CREATE INDEX IF NOT EXISTS preview_visits_slug_ts ON preview_visits (slug, ts)",
];

// Our own egress addresses, in the database so the list can grow without a deploy.
// INTERNAL_IPS in wrangler.toml stays as the seed and as a fallback.
const IPS_DDL = "CREATE TABLE IF NOT EXISTS internal_ips (ip TEXT PRIMARY KEY, note TEXT, added_at TEXT NOT NULL)";

// Anything that is a script rather than a person browsing. Our own checks run
// from curl and from the cloud browser, so both land here as internal.
const AUTOMATION_UA =
  /headlesschrome|playwright|puppeteer|phantomjs|selenium|cloudbrowser|chrome-lighthouse|curl\/|wget\/|python-requests|python-urllib|node-fetch|undici|axios\/|go-http-client|okhttp|libwww|httpclient/i;

async function sha16(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("") //
    .slice(0, 16);
}

async function internalIps(env: Env): Promise<string[]> {
  const seed = String(env.INTERNAL_IPS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  try {
    await env.DB.prepare(IPS_DDL).run();
    const rows = await env.DB.prepare("SELECT ip FROM internal_ips").all<{ ip: string }>();
    return [...new Set([...seed, ...(rows.results ?? []).map((r) => r.ip)])];
  } catch {
    return seed;
  }
}

async function visitFacts(req: Request, env: Env) {
  const cf = (req as unknown as { cf?: Record<string, unknown> }).cf || {};
  const ip = String(cf.connectingIp || req.headers.get("cf-connecting-ip") || "");
  const ua = req.headers.get("user-agent") || "";
  const bot = (cf.botManagement as { score?: number } | undefined)?.score;
  // A load we made ourselves can say so: the preview beacon passes ?internal=1 through.
  const marked = new URL(req.url).searchParams.get("internal") === "1";
  const listed = await internalIps(env);
  const internal = !ua || marked || listed.includes(ip) || AUTOMATION_UA.test(ua);
  return {
    ip,
    ua,
    country: cf.country ? String(cf.country) : null,
    bot_score: typeof bot === "number" ? bot : null,
    is_internal: internal,
  };
}

async function recordView({ req, env, params }: Ctx): Promise<Response> {
  const slug = String(params.slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,64}$/.test(slug)) return json({ ok: false, error: "bad slug" }, 400);
  await env.DB.prepare(VIEWS_DDL).run();
  await env.DB.prepare(
    "INSERT INTO showroom_views (slug, n, updated_at) VALUES (?, 1, ?) ON CONFLICT(slug) DO UPDATE SET n = n + 1, updated_at = excluded.updated_at",
  )
    .bind(slug, new Date().toISOString())
    .run();
  // The visit log is extra detail: a failure here must not lose the count.
  try {
    for (const ddl of VISITS_DDL) await env.DB.prepare(ddl).run();
    const facts = await visitFacts(req, env);
    const salt = env.VISIT_SALT || "veyera-previews";
    const ipHash = facts.ip ? await sha16(`${salt}:${facts.ip}`) : null;
    await env.DB.prepare(
      "INSERT INTO preview_visits (ts, slug, country, ip_hash, ua, referer, bot_score, is_internal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        new Date().toISOString(),
        slug,
        facts.country,
        ipHash,
        facts.ua.slice(0, 400),
        (req.headers.get("referer") || "").slice(0, 400),
        facts.bot_score,
        facts.is_internal ? 1 : 0,
      )
      .run();
  } catch (err) {
    console.error("visit log failed", err);
  }
  const row = await env.DB.prepare("SELECT n FROM showroom_views WHERE slug = ?").bind(slug).first<{ n: number }>();
  return json({ slug, views: Number(row?.n ?? 0) });
}

async function listViews({ env }: Ctx): Promise<Response> {
  await env.DB.prepare(VIEWS_DDL).run();
  const rows = await env.DB.prepare("SELECT slug, n, updated_at FROM showroom_views ORDER BY slug").all<{
    slug: string;
    n: number;
    updated_at: string;
  }>();
  const showrooms = rows.results ?? [];
  const total = showrooms.reduce((sum, r) => sum + Number(r.n ?? 0), 0);
  return json({ total, showrooms });
}

/** One-time repair: rows written before an internal IP was listed get flagged. */
async function backfillVisits({ env, url }: Ctx): Promise<Response> {
  const key = env.VISITS_KEY || "";
  if (!key || url.searchParams.get("key") !== key) return json({ error: "not_found" }, 404);
  for (const ddl of VISITS_DDL) await env.DB.prepare(ddl).run();
  const salt = env.VISIT_SALT || "veyera-previews";
  const ips = await internalIps(env);
  let fixed = 0;
  for (const ip of ips) {
    const h = await sha16(`${salt}:${ip}`);
    const res = await env.DB.prepare("UPDATE preview_visits SET is_internal = 1 WHERE ip_hash = ? AND is_internal = 0")
      .bind(h)
      .run();
    fixed += Number((res as unknown as { meta?: { changes?: number } }).meta?.changes ?? 0);
  }
  return json({ fixed, internal_ips: ips.length });
}

/** Add, list or remove our own egress addresses. Changes take effect on the next visit. */
async function manageInternalIps({ env, url, req }: Ctx): Promise<Response> {
  const key = env.VISITS_KEY || "";
  if (!key || url.searchParams.get("key") !== key) return json({ error: "not_found" }, 404);
  await env.DB.prepare(IPS_DDL).run();
  const ip = (url.searchParams.get("ip") || "").trim();
  if (req.method === "POST") {
    if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return json({ error: "bad ip" }, 400);
    const note = (url.searchParams.get("note") || "").slice(0, 120);
    await env.DB.prepare("INSERT INTO internal_ips (ip, note, added_at) VALUES (?, ?, ?) ON CONFLICT(ip) DO UPDATE SET note = excluded.note")
      .bind(ip, note, new Date().toISOString())
      .run();
    const salt = env.VISIT_SALT || "veyera-previews";
    const h = await sha16(`${salt}:${ip}`);
    const res = await env.DB.prepare("UPDATE preview_visits SET is_internal = 1 WHERE ip_hash = ? AND is_internal = 0")
      .bind(h)
      .run();
    const fixed = Number((res as unknown as { meta?: { changes?: number } }).meta?.changes ?? 0);
    return json({ added: ip, backfilled: fixed });
  }
  if (req.method === "DELETE") {
    if (!ip) return json({ error: "bad ip" }, 400);
    await env.DB.prepare("DELETE FROM internal_ips WHERE ip = ?").bind(ip).run();
    return json({ removed: ip });
  }
  const rows = await env.DB.prepare("SELECT ip, note, added_at FROM internal_ips ORDER BY added_at").all();
  return json({
    seed: String(env.INTERNAL_IPS || "").split(",").map((s) => s.trim()).filter(Boolean),
    added: rows.results ?? [],
    effective: await internalIps(env),
  });
}

/** Internal vs external preview visits per showroom. Requires ?key=<VISITS_KEY>. */
async function listVisits({ env, url }: Ctx): Promise<Response> {
  const key = env.VISITS_KEY || "";
  if (key && url.searchParams.get("key") !== key) return json({ error: "not_found" }, 404);
  for (const ddl of VISITS_DDL) await env.DB.prepare(ddl).run();
  const days = Math.min(Math.max(Number(url.searchParams.get("days") || 7) || 7, 1), 90);
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const per = await env.DB.prepare(
    "SELECT slug, SUM(CASE WHEN is_internal = 0 THEN 1 ELSE 0 END) AS external, SUM(CASE WHEN is_internal = 1 THEN 1 ELSE 0 END) AS internal, MAX(CASE WHEN is_internal = 0 THEN ts END) AS last_external_at FROM preview_visits WHERE ts >= ? GROUP BY slug ORDER BY external DESC, slug",
  )
    .bind(since)
    .all<{ slug: string; external: number; internal: number; last_external_at: string | null }>();
  const showrooms = (per.results ?? []).map((r) => ({
    slug: r.slug,
    external: Number(r.external ?? 0),
    internal: Number(r.internal ?? 0),
    last_external_at: r.last_external_at,
  }));
  const out: Record<string, unknown> = {
    days,
    since,
    totals: {
      external: showrooms.reduce((s, r) => s + r.external, 0),
      internal: showrooms.reduce((s, r) => s + r.internal, 0),
    },
    showrooms,
  };
  const rows = await env.DB.prepare(
    "SELECT ts, slug, country, ip_hash, ua, referer, bot_score, is_internal FROM preview_visits WHERE ts >= ? ORDER BY ts DESC LIMIT 200",
  )
    .bind(since)
    .all();
  out.recent = rows.results ?? [];
  return json(out);
}

// ---------------------------------------------------------------- routing

const ROUTES: [string, string, (ctx: Ctx) => Promise<Response>][] = [
  ["POST", "/api/dealer/register", register],
  ["POST", "/api/dealer/login", login],
  ["POST", "/api/dealer/logout", logout],
  ["GET", "/api/dealer/me", me],
  ["GET", "/api/dealer/cars", myCars],
  ["POST", "/api/dealer/cars", createCarRoute],
  ["PATCH", "/api/dealer/cars/:id", updateCarRoute],
  ["DELETE", "/api/dealer/cars/:id", deleteCarRoute],
  ["POST", "/api/dealer/cars/:id/images", uploadImages],
  ["DELETE", "/api/dealer/images/:id", deleteImageRoute],
  ["POST", "/api/dealer/import", importCars],
  ["GET", "/api/dealer/leads", myLeads],
  ["POST", "/api/dealer/brand", saveBrand],
  ["POST", "/api/dealer/logo", saveLogo],
  ["DELETE", "/api/dealer/logo", removeLogo],
  ["GET", "/api/public/dealer/:slug", publicDealer],
  ["GET", "/api/public/dealer/:slug/logo", publicLogo],
  ["GET", "/api/public/cars/:id", publicCar],
  ["POST", "/api/public/leads", publicLead],
  ["POST", "/api/public/chat", publicChat],
  ["GET", "/media/:photoId", servePhoto],
  ["DELETE", "/api/dealer/account", deleteAccount],
  ["POST", "/api/public/view/:slug", recordView],
  ["GET", "/api/public/views", listViews],
  ["GET", "/api/public/visits", listVisits],
  ["POST", "/api/public/visits/backfill", backfillVisits],
  ["GET", "/api/public/visits/ips", manageInternalIps],
  ["POST", "/api/public/visits/ips", manageInternalIps],
  ["DELETE", "/api/public/visits/ips", manageInternalIps],
  ["GET", "/api/health", health],
];

function matchRoute(pattern: string, path: string): Record<string, string> | null {
  const want = pattern.split("/");
  const got = path.split("/");
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    const w = want[i];
    if (w.startsWith(":")) {
      if (!got[i]) return null;
      params[w.slice(1)] = decodeURIComponent(got[i]);
    } else if (w !== got[i]) {
      return null;
    }
  }
  return params;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    let pathMatched = false;
    try {
      if (path.startsWith("/api/")) {
        await ensureConditionColumn(env.DB);
        await ensureDefaultLangColumn(env.DB);
      }
      for (const [method, pattern, handler] of ROUTES) {
        const params = matchRoute(pattern, path);
        if (!params) continue;
        pathMatched = true;
        if (method !== req.method) continue;
        return await handler({ req, env, url, params });
      }
      if (pathMatched) return json({ error: "method_not_allowed" }, 405);
      if (path.startsWith("/api/")) return json({ error: "not_found" }, 404);
      if (env.ASSETS) {
        const res = await env.ASSETS.fetch(req);
        const type = res.headers.get("content-type") || "";
        if (!type.includes("text/html")) return res;
        // The shell names the current hashed bundle, so it must never be reused
        // from a cache: a stale copy points at a bundle a later deploy removed.
        const out = new Response(res.body, res);
        out.headers.set("cache-control", "no-store, must-revalidate");
        return out;
      }
      return json({ error: "not_found" }, 404);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: "bad_request", message: err.message }, err.status);
      console.error("worker error", err);
      return json({ error: "server_error", message: "حصل خطأ في السيرفر" }, 500);
    }
  },
};
