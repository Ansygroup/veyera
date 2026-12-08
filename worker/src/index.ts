// Veyera dealer platform - phase 1 API (Cloudflare Worker, D1).
// Step 1 covers dealer signup/login, server-side sessions, and tenant isolation:
// every dealer-scoped read is filtered by the dealer id taken from the session,
// never from anything the client sends.

import { clearCookie, cookies, HttpError, json, readJson, setCookie, unauthorized } from "./http";
import { SESSION_COOKIE, verifyPassword } from "./auth";
import { Conflict, createDealer, createSession, deleteSession, findDealerByEmail, listCars, sessionDealer, storedPassword, type Dealer } from "./db";
import { dealerName, email as readEmail, password as readPassword } from "./validate";

export interface Env {
  DB: D1Database;
  SECURE_COOKIES?: string;
}

type Ctx = { req: Request; env: Env; url: URL };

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
];

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    try {
      for (const [method, route, handler] of routes) {
        if (route === path && method === req.method) return await handler({ req, env, url });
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
