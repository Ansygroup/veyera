// Veyera dealer platform - phase 1 API (Cloudflare Worker, D1).
// Step 1 covers dealer signup/login, server-side sessions, and tenant isolation:
// every dealer-scoped read is filtered by the dealer id taken from the session,
// never from anything the client sends.

import { clearCookie, cookies, HttpError, json, readJson, setCookie, unauthorized } from "./http";
import { SESSION_COOKIE, hashPassword, verifyPassword } from "./auth";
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
  deleteOtherSessions,
  deleteSession,
  findDealerByEmail,
  addLead,
  countNewLeads,
  findDealerRowById,
  listLeads,
  logoOf,
  markLeadsSeen,
  matchCars,
  setChatora,
  setGeo,
  profileById,
  profileBySlug,
  setLogo,
  updateBrand,
  findDealerBySlug,
  getCar,
  getPhoto,
  listPublishedCars,
  photoIdsByCar,
  listCars,
  listPhotos,
  sessionDealer,
  setDealerPassword,
  storedPassword,
  updateCar,
  type Dealer,
} from "./db";
import { carFields, dealerName, email as readEmail, password as readPassword, photoContentType } from "./validate";
import { aboutPage, carPage, carsPage, contactPage, homePage, notFoundPage, type Brand, type PageCar } from "./page";
import { accountPage, authPage, brandPage, chatPage, dashboardPage, errorPage, leadsPage, type UiCar } from "./ui";

export interface Env {
  DB: D1Database;
  SECURE_COOKIES?: string;
  /** Shared invite code a dealer needs to open an account. Unset means signup is closed. */
  SIGNUP_CODE?: string;
  /** Swap-in for the geocoder so tests never touch the network. */
  GEOCODE_FETCH?: typeof fetch;
}

type Ctx = { req: Request; env: Env; url: URL; params: Record<string, string> };

/** Signup is closed unless the deployment sets a code and the request sends it. */
function signupCodeOk(env: Env, given: unknown): boolean {
  const code = env.SIGNUP_CODE;
  return !!code && typeof given === "string" && given.trim() === code;
}

async function signup({ req, env }: Ctx): Promise<Response> {
  const body = await readJson(req);
  if (!signupCodeOk(env, (body as { code?: unknown }).code)) {
    throw new HttpError(403, "invite code is wrong");
  }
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

/** Turns a dealer row into the values the public template renders. */
const brandOf = (p: {
  name: string; slug: string; brand_color: string | null; logo_type: string | null;
  address: string | null; map_url: string | null; whatsapp: string | null; hours: string | null; about: string | null;
  chatora_key: string | null; chatora_on: number; geo_lat: number | null; geo_lon: number | null;
}): Brand => ({
  name: p.name,
  slug: p.slug,
  color: p.brand_color,
  hasLogo: !!p.logo_type,
  address: p.address ?? "",
  mapUrl: p.map_url ?? "",
  whatsapp: p.whatsapp ?? "",
  hours: p.hours ?? "",
  about: p.about ?? "",
  lat: p.geo_lat,
  lon: p.geo_lon,
  chatOn: p.chatora_on === 1 && !!p.chatora_key,
  chatEmbed: p.chatora_key,
});

const notFound = () => new Response(notFoundPage(), { status: 404, headers: HTML });
const publicPage = (html: string) => new Response(html, { headers: { ...HTML, "cache-control": "public, max-age=60" } });

/** The dealer's public site: /d/<slug> and its pages. */
async function showroom({ env, params, url }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  const brand = brandOf(profile);
  if (url.searchParams.get("lead") === "1") brand.flash = "وصلنا رقمك، المعرض هيكلمك في أقرب وقت.";
  return publicPage(homePage(brand, await publicCars(env, profile.id)));
}

async function showroomCars({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  return publicPage(carsPage(brandOf(profile), await publicCars(env, profile.id)));
}

async function showroomCar({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  const car = (await publicCars(env, profile.id)).find((c) => c.id === params.id);
  if (!car) return notFound();
  return publicPage(carPage(brandOf(profile), car));
}

async function showroomAbout({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  return publicPage(aboutPage(brandOf(profile)));
}

async function showroomContact({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  return publicPage(contactPage(brandOf(profile)));
}

async function showroomLogo({ env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  const logo = await logoOf(env.DB, profile.id);
  if (!logo) return json({ error: "not found" }, 404);
  const bytes = logo.logo_bytes instanceof ArrayBuffer ? new Uint8Array(logo.logo_bytes) : new Uint8Array(logo.logo_bytes);
  return new Response(bytes, { headers: { "content-type": logo.logo_type, "cache-control": "public, max-age=300" } });
}

const BRAND_MAX_LOGO = 400 * 1024;

/** Address to coordinates, once per address, with Nominatim's usage rules. */
async function geocode(env: Env, address: string): Promise<{ lat: number; lon: number } | null> {
  const doFetch = env.GEOCODE_FETCH ?? fetch;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
    const res = await doFetch(url, { headers: { "user-agent": "VeyeraDealerPlatform/1.0 (dealer showroom map)" } });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    const lat = Number(rows[0]?.lat);
    const lon = Number(rows[0]?.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  } catch {
    return null;
  }
}
const clean = (value: string | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed.slice(0, 600) : null;
};

const phoneOk = (value: string): boolean => /^[+\d][\d\s-]{6,19}$/.test(value.trim());

/** A visitor leaving their number from the showroom chat. */
async function showroomLead({ req, env, params }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return notFound();
  const form = await formBody(req);
  const back = (query: string) => REDIRECT(`/d/${encodeURIComponent(params.slug)}${query}`);
  const name = (form.name ?? "").trim();
  const phone = (form.phone ?? "").trim();
  if (name.length < 2 || name.length > 60) return back("?lead=err-name");
  if (!phoneOk(phone)) return back("?lead=err-phone");
  const carText = (form.car ?? "").trim().slice(0, 120) || null;
  const car = carText ? (await publicCars(env, profile.id)).find((c) => c.title === carText) : undefined;
  await addLead(env.DB, profile.id, {
    name,
    phone,
    carId: car?.id ?? null,
    carTitle: car?.title ?? carText,
    message: null,
  });
  const path = (form.path ?? "").trim();
  const target = path.startsWith("/d/") && !path.includes("//") ? path : `/d/${encodeURIComponent(params.slug)}`;
  return REDIRECT(`${target}${target.includes("?") ? "&" : "?"}lead=1`);
}

/** The chat asks this for real stock before it recommends anything. */
async function showroomMatch({ env, params, url }: Ctx): Promise<Response> {
  const profile = await profileBySlug(env.DB, params.slug);
  if (!profile) return json({ error: "dealer not found" }, 404);
  const raw = Number(url.searchParams.get("budget") ?? "");
  const budget = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
  const rows = await matchCars(env.DB, profile.id, budget);
  const cars = rows.map((row) => ({
    id: row.id,
    title: row.title,
    price: row.price,
    year: row.year,
    url: `/d/${profile.slug}/cars/${row.id}`,
  }));
  return json(
    { dealer: profile.name, count: cars.length, cars },
    200,
    { "access-control-allow-origin": "*", "cache-control": "public, max-age=30" },
  );
}

async function leadsView({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const leads = await listLeads(env.DB, dealer.id);
  await markLeadsSeen(env.DB, dealer.id);
  return page(leadsPage(dealer, leads));
}

async function chatView({ req, env, url }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const profile = await profileById(env.DB, dealer.id);
  if (!profile) return REDIRECT("/login");
  return page(chatPage(profile, { error: url.searchParams.get("err") ?? undefined, ok: url.searchParams.get("ok") ?? undefined }));
}

async function chatSubmit({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const form = await formBody(req);
  const key = (form.chatora_key ?? "").trim().slice(0, 4000) || null;
  const on = (form.chatora_on ?? "") === "on";
  if (on && !key) return REDIRECT(`/chat?err=${encodeURIComponent("حط كود الشات الأول قبل ما تشغله")}`);
  await setChatora(env.DB, dealer.id, key, on && !!key);
  return REDIRECT(`/chat?ok=${encodeURIComponent(on && key ? "الشات اتشغل" : "الشات متوقف")}`);
}

async function brandView({ req, env, url }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const profile = await profileById(env.DB, dealer.id);
  if (!profile) return REDIRECT("/login");
  return page(brandPage(profile, { error: url.searchParams.get("err") ?? undefined, ok: url.searchParams.get("ok") ?? undefined }));
}

async function brandSubmit({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const form = await formBody(req);
  const back = (message: string) => REDIRECT(`/brand?err=${encodeURIComponent(message)}`);
  const color = (form.brand_color ?? "").trim();
  if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) return back("اللون لازم يكون كود هيكس زي #d4f03a");
  const mapUrl = (form.map_url ?? "").trim();
  if (mapUrl && !/^https?:\/\//i.test(mapUrl)) return back("لينك الخريطة لازم يبدأ بـ http");
  const whatsapp = (form.whatsapp ?? "").trim();
  if (whatsapp && !/^[+\d][\d\s-]{5,19}$/.test(whatsapp)) return back("رقم الواتساب مش صحيح");
  const address = clean(form.address);
  await updateBrand(env.DB, dealer.id, {
    brand_color: color || null,
    address,
    map_url: mapUrl || null,
    whatsapp: whatsapp || null,
    hours: clean(form.hours),
    about: clean(form.about),
  });
  const profile = await profileById(env.DB, dealer.id);
  if (address && (!profile?.geo_lat || profile.geo_query !== address)) {
    const point = await geocode(env, address);
    await setGeo(env.DB, dealer.id, point?.lat ?? null, point?.lon ?? null, point ? address : null);
  } else if (!address) {
    await setGeo(env.DB, dealer.id, null, null, null);
  }
  return REDIRECT(`/brand?ok=${encodeURIComponent("هوية المعرض اتحفظت")}`);
}

async function brandLogo({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const type = req.headers.get("content-type") ?? "";
  if (!type.includes("form-data")) throw new HttpError(400, "form expected");
  const form = await req.formData();
  const file = form.get("logo");
  if (!(file instanceof File) || file.size === 0) return REDIRECT(`/brand?err=${encodeURIComponent("اختار صورة الشعار الأول")}`);
  if (file.size > BRAND_MAX_LOGO) return REDIRECT(`/brand?err=${encodeURIComponent("الشعار أكبر من 400 كيلو")}`);
  let contentType: string;
  try {
    contentType = photoContentType(file.type);
  } catch {
    return REDIRECT(`/brand?err=${encodeURIComponent("الشعار لازم يكون صورة jpeg أو png أو webp")}`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  await setLogo(env.DB, dealer.id, contentType, bytes);
  return REDIRECT(`/brand?ok=${encodeURIComponent("الشعار اتحفظ")}`);
}

const REDIRECT = (location: string, extra: Record<string, string> = {}) =>
  new Response(null, { status: 303, headers: { location, ...extra } });

const page = (body: string, status = 200, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { ...HTML, ...extra } });

/** Form fields as plain strings, for the no-JavaScript dashboard forms. */
async function formBody(req: Request): Promise<Record<string, string>> {
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!type.includes("form-data") && !type.includes("x-www-form-urlencoded")) {
    throw new HttpError(400, "form expected");
  }
  const form = await req.formData();
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

async function dashboardData(env: Env, dealerId: string): Promise<UiCar[]> {
  const [cars, photos] = await Promise.all([listCars(env.DB, dealerId), photoIdsByCar(env.DB, dealerId)]);
  return cars.map((car) => ({
    ...car,
    photos: (photos.get(car.id) ?? []).map((id) => ({ id, content_type: "image/jpeg" })),
  }));
}

async function root({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  return REDIRECT(dealer ? "/dashboard" : "/login");
}

async function loginPage({ req, env, url }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (dealer) return REDIRECT("/dashboard");
  return page(authPage("login", url.searchParams.get("err") ?? undefined));
}

async function signupPage({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (dealer) return REDIRECT("/dashboard");
  return page(authPage("signup"));
}

async function loginSubmit({ req, env }: Ctx): Promise<Response> {
  const form = await formBody(req);
  try {
    const email = readEmail(form);
    const password = readPassword(form);
    const row = await findDealerByEmail(env.DB, email);
    const ok = row ? await verifyPassword(password, storedPassword(row)) : false;
    if (!row || !ok) return page(authPage("login", "الإيميل أو الباسورد غلط"), 401);
    const session = await createSession(env.DB, row.id);
    return REDIRECT("/dashboard", {
      "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, env.SECURE_COOKIES !== "0"),
    });
  } catch (err) {
    if (err instanceof HttpError) return page(authPage("login", err.message), err.status);
    throw err;
  }
}

async function signupSubmit({ req, env }: Ctx): Promise<Response> {
  const form = await formBody(req);
  if (!signupCodeOk(env, form.code)) {
    return page(authPage("signup", "كود الدعوة غلط أو ناقص"), 403);
  }
  try {
    const dealer = await createDealer(env.DB, {
      email: readEmail(form),
      name: dealerName(form),
      password: readPassword(form),
    });
    const session = await createSession(env.DB, dealer.id);
    return REDIRECT("/dashboard", {
      "set-cookie": setCookie(SESSION_COOKIE, session.token, session.maxAge, env.SECURE_COOKIES !== "0"),
    });
  } catch (err) {
    if (err instanceof Conflict) return page(authPage("signup", "الإيميل ده مسجل قبل كده"), 409);
    if (err instanceof HttpError) return page(authPage("signup", err.message), err.status);
    throw err;
  }
}

async function logoutSubmit({ req, env }: Ctx): Promise<Response> {
  const token = cookies(req)[SESSION_COOKIE];
  if (token) await deleteSession(env.DB, token);
  return REDIRECT("/login", { "set-cookie": clearCookie(SESSION_COOKIE, env.SECURE_COOKIES !== "0") });
}

const PASSWORD_MIN = 10;

async function accountView({ req, env, url }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  return page(accountPage(dealer, { error: url.searchParams.get("err") ?? undefined, ok: url.searchParams.get("ok") ?? undefined }));
}

async function accountSubmit({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const form = await formBody(req);
  const current = form.current ?? "";
  const next = form.next ?? "";
  const confirm = form.confirm ?? "";
  const back = (message: string) => REDIRECT(`/account?err=${encodeURIComponent(message)}`);
  if (next.length < PASSWORD_MIN) return back(`الباسورد الجديد لازم ${PASSWORD_MIN} حروف على الأقل`);
  if (next !== confirm) return back("الباسورد الجديد وتأكيده مش زي بعض");
  const row = await findDealerRowById(env.DB, dealer.id);
  if (!row || !(await verifyPassword(current, storedPassword(row)))) return back("الباسورد القديم غلط");
  await setDealerPassword(env.DB, dealer.id, await hashPassword(next));
  const token = cookies(req)[SESSION_COOKIE] ?? "";
  const closed = await deleteOtherSessions(env.DB, dealer.id, token);
  const ok = closed ? `الباسورد اتغير، وقفلنا ${closed} جلسة تانية` : "الباسورد اتغير";
  return REDIRECT(`/account?ok=${encodeURIComponent(ok)}`);
}

async function dashboard({ req, env, url }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const cars = await dashboardData(env, dealer.id);
  const [newLeads, recent] = await Promise.all([countNewLeads(env.DB, dealer.id), listLeads(env.DB, dealer.id, 1)]);
  return page(
    dashboardPage(dealer, cars, {
      error: url.searchParams.get("err") ?? undefined,
      ok: url.searchParams.get("ok") ?? undefined,
      newLeads,
      lastLead: recent[0] ?? null,
    }),
  );
}

async function dashboardCreateCar({ req, env }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const form = await formBody(req);
  try {
    await createCar(env.DB, dealer.id, carFields(form, "create") as never);
  } catch (err) {
    if (err instanceof HttpError) return REDIRECT(`/dashboard?err=${encodeURIComponent(err.message)}`);
    throw err;
  }
  return REDIRECT("/dashboard?ok=" + encodeURIComponent("العربية اتضافت"));
}

async function dashboardUpdateCar({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const form = await formBody(req);
  try {
    const patch = carFields(form, "patch");
    if (!Object.keys(patch).length) throw new HttpError(400, "nothing to update");
    const car = await updateCar(env.DB, dealer.id, params.id, patch);
    if (!car) return page(errorPage("العربية مش موجودة"), 404);
  } catch (err) {
    if (err instanceof HttpError) return REDIRECT(`/dashboard?err=${encodeURIComponent(err.message)}`);
    throw err;
  }
  return REDIRECT("/dashboard?ok=" + encodeURIComponent("التعديلات اتحفظت"));
}

async function dashboardDeleteCar({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const ok = await deleteCar(env.DB, dealer.id, params.id);
  if (!ok) return page(errorPage("العربية مش موجودة"), 404);
  return REDIRECT("/dashboard?ok=" + encodeURIComponent("العربية اتمسحت"));
}

async function dashboardUploadPhoto({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const car = await getCar(env.DB, dealer.id, params.id);
  if (!car) return page(errorPage("العربية مش موجودة"), 404);
  const type = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!type.includes("form-data")) throw new HttpError(400, "form expected");
  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return REDIRECT(`/dashboard?err=${encodeURIComponent("اختار صورة الأول")}`);
  }
  const contentType = photoContentType(file.type);
  if (file.size > MAX_PHOTO_BYTES) return REDIRECT(`/dashboard?err=${encodeURIComponent("الصورة أكبر من 900 كيلو")}`);
  if ((await countPhotos(env.DB, car.id)) >= MAX_PHOTOS_PER_CAR) {
    return REDIRECT(`/dashboard?err=${encodeURIComponent("أقصى عدد صور للعربية 6")}`);
  }
  await addPhoto(env.DB, dealer.id, car.id, contentType, new Uint8Array(await file.arrayBuffer()));
  return REDIRECT("/dashboard?ok=" + encodeURIComponent("الصورة اترفعت"));
}

async function dashboardDeletePhoto({ req, env, params }: Ctx): Promise<Response> {
  const dealer = await currentDealer(req, env);
  if (!dealer) return REDIRECT("/login");
  const ok = await deletePhoto(env.DB, dealer.id, params.id, params.photoId);
  if (!ok) return page(errorPage("الصورة مش موجودة"), 404);
  return REDIRECT("/dashboard?ok=" + encodeURIComponent("الصورة اتمسحت"));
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
  ["GET", "/d/:slug/cars", showroomCars],
  ["GET", "/d/:slug/cars/:id", showroomCar],
  ["GET", "/d/:slug/about", showroomAbout],
  ["GET", "/d/:slug/contact", showroomContact],
  ["GET", "/d/:slug/logo", showroomLogo],
  ["POST", "/d/:slug/lead", showroomLead],
  ["GET", "/d/:slug/match", showroomMatch],
  ["GET", "/leads", leadsView],
  ["GET", "/chat", chatView],
  ["POST", "/chat", chatSubmit],
  ["GET", "/brand", brandView],
  ["POST", "/brand", brandSubmit],
  ["POST", "/brand/logo", brandLogo],
  ["GET", "/", root],
  ["GET", "/login", loginPage],
  ["POST", "/login", loginSubmit],
  ["GET", "/signup", signupPage],
  ["POST", "/signup", signupSubmit],
  ["POST", "/logout", logoutSubmit],
  ["GET", "/account", accountView],
  ["POST", "/account", accountSubmit],
  ["GET", "/dashboard", dashboard],
  ["POST", "/dashboard/cars", dashboardCreateCar],
  ["POST", "/dashboard/cars/:id", dashboardUpdateCar],
  ["POST", "/dashboard/cars/:id/delete", dashboardDeleteCar],
  ["POST", "/dashboard/cars/:id/photos", dashboardUploadPhoto],
  ["POST", "/dashboard/cars/:id/photos/:photoId/delete", dashboardDeletePhoto],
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
