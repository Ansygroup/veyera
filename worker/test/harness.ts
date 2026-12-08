// Shared test harness: a real SQLite database behind a small D1 facade, loaded
// with the worker's own migrations, plus helpers for calling the worker.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import worker from "../src/index";
import { makeD1 } from "./d1-sqlite";

const DIR = fileURLToPath(new URL("../migrations/", import.meta.url));

/** All migrations, in order, as one script. */
export function schemaSql(): string {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(DIR + f, "utf8"))
    .join("\n");
}

export type Env = { DB: D1Database; SECURE_COOKIES: string; SIGNUP_CODE: string; GEOCODE_FETCH?: typeof fetch };
export const TEST_CODE = "test-code";
export type Harness = { env: Env; raw: ReturnType<typeof makeD1>["raw"] };

export function setup(): Harness {
  const { d1, raw } = makeD1();
  raw.exec(schemaSql());
  const noGeo: typeof fetch = async () =>
    new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
  return { env: { DB: d1, SECURE_COOKIES: "0", SIGNUP_CODE: TEST_CODE, GEOCODE_FETCH: noGeo }, raw };
}

export function call(
  env: Env,
  path: string,
  init: {
    method?: string;
    body?: unknown;
    cookie?: string;
    raw?: { body: Uint8Array; contentType: string };
    form?: FormData;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (init.cookie) headers.cookie = init.cookie;
  if (init.raw) headers["content-type"] = init.raw.contentType;
  const body = init.form ?? (init.raw ? init.raw.body : init.body === undefined ? undefined : JSON.stringify(init.body));
  return worker.fetch(
    new Request(`https://veyera.test${path}`, {
      method: init.method ?? (body === undefined ? "GET" : "POST"),
      headers,
      body: body as BodyInit | undefined,
    }),
    env as never,
  );
}

export const cookieOf = (res: Response): string => (res.headers.get("set-cookie") ?? "").split(";")[0];

/** Opens a dealer account the way the template's signup form does. */
export async function signup(env: Env, email: string, name: string, password = "correct horse battery") {
  const res = await call(env, "/api/dealer/register", {
    body: { email, name, password, code: TEST_CODE, city: "الجيزة", phone: "+201000000001" },
  });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { dealer: { id: string; slug: string; name: string } };
  return { dealer: body.dealer, cookie: cookieOf(res) };
}
