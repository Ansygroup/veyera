import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import { makeD1 } from "./d1-sqlite";
import { TEST_CODE, schemaSql } from "./harness";

const schema = schemaSql();

type Harness = { env: { DB: D1Database; SECURE_COOKIES: string }; raw: ReturnType<typeof makeD1>["raw"] };

function setup(): Harness {
  const { d1, raw } = makeD1();
  raw.exec(schema);
  return { env: { DB: d1, SECURE_COOKIES: "0", SIGNUP_CODE: TEST_CODE }, raw };
}

function call(env: Harness["env"], path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const headers: Record<string, string> = {};
  if (init.body !== undefined) headers["content-type"] = "application/json";
  if (init.cookie) headers.cookie = init.cookie;
  return worker.fetch(
    new Request(`https://veyera.test${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
    env as never,
  );
}

const cookieOf = (res: Response): string => (res.headers.get("set-cookie") ?? "").split(";")[0];

async function signup(env: Harness["env"], email: string, name: string, password = "correct horse battery") {
  const res = await call(env, "/api/auth/signup", { body: { email, name, password, code: TEST_CODE } });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { dealer: { id: string; slug: string } };
  return { dealer: body.dealer, cookie: cookieOf(res) };
}

describe("dealer auth", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("signs a dealer up, sets an HttpOnly session cookie, and answers /api/me", async () => {
    const res = await call(h.env, "/api/auth/signup", {
      body: { email: "Owner@Example.com", name: "Caspian Auto Sales", password: "correct horse battery", code: TEST_CODE },
    });
    expect(res.status).toBe(201);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^veyera_session=/);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    const body = (await res.json()) as { dealer: { email: string; name: string; slug: string } };
    expect(body.dealer.email).toBe("owner@example.com");
    expect(body.dealer.slug).toBe("caspian-auto-sales");

    const me = await call(h.env, "/api/me", { cookie: cookieOf(res) });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { dealer: { slug: string } }).dealer.slug).toBe("caspian-auto-sales");
  });

  it("refuses a second dealer on the same email", async () => {
    await signup(h.env, "owner@example.com", "Caspian Auto Sales");
    const dup = await call(h.env, "/api/auth/signup", {
      body: { email: "OWNER@example.com", name: "Someone Else", password: "another long password", code: TEST_CODE },
    });
    expect(dup.status).toBe(409);
  });

  it("rejects a wrong password and accepts the right one", async () => {
    await signup(h.env, "owner@example.com", "Caspian Auto Sales", "correct horse battery");
    const wrong = await call(h.env, "/api/auth/login", { body: { email: "owner@example.com", password: "wrong password" } });
    expect(wrong.status).toBe(401);
    const right = await call(h.env, "/api/auth/login", { body: { email: "owner@example.com", password: "correct horse battery" } });
    expect(right.status).toBe(200);
    expect((await call(h.env, "/api/me", { cookie: cookieOf(right) })).status).toBe(200);
  });

  it("validates email and password on signup", async () => {
    const badEmail = await call(h.env, "/api/auth/signup", { body: { email: "nope", name: "X Dealer", password: "long enough", code: TEST_CODE } });
    expect(badEmail.status).toBe(400);
    const shortPass = await call(h.env, "/api/auth/signup", { body: { email: "a@b.co", name: "X Dealer", password: "short", code: TEST_CODE } });
    expect(shortPass.status).toBe(400);
  });

  it("gives every dealer a unique slug even with the same name", async () => {
    const a = await signup(h.env, "a@example.com", "Main Street Motors");
    const b = await signup(h.env, "b@example.com", "Main Street Motors");
    expect(a.dealer.slug).toBe("main-street-motors");
    expect(b.dealer.slug).toBe("main-street-motors-2");
  });
});

describe("tenant isolation", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("returns only the signed-in dealer's cars, never another dealer's", async () => {
    const a = await signup(h.env, "a@example.com", "Dealer A");
    const b = await signup(h.env, "b@example.com", "Dealer B");
    h.raw.prepare("INSERT INTO cars (id, dealer_id, title, make, model, year, price, mileage, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run("car_a", a.dealer.id, "A car", "Kia", "Sportage", 2020, 10000, 0, "draft", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z");
    h.raw.prepare("INSERT INTO cars (id, dealer_id, title, make, model, year, price, mileage, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run("car_b", b.dealer.id, "B car", "Kia", "Sportage", 2020, 20000, 0, "draft", "2026-01-02T00:00:00Z", "2026-01-02T00:00:00Z");

    const forA = (await (await call(h.env, "/api/dealer/cars", { cookie: a.cookie })).json()) as { cars: Array<{ id: string }> };
    const forB = (await (await call(h.env, "/api/dealer/cars", { cookie: b.cookie })).json()) as { cars: Array<{ id: string }> };
    expect(forA.cars.map((c) => c.id)).toEqual(["car_a"]);
    expect(forB.cars.map((c) => c.id)).toEqual(["car_b"]);
  });

  it("ignores a dealer id the client tries to pass", async () => {
    const a = await signup(h.env, "a@example.com", "Dealer A");
    const b = await signup(h.env, "b@example.com", "Dealer B");
    h.raw.prepare("INSERT INTO cars (id, dealer_id, title, make, model, year, price, mileage, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run("car_b", b.dealer.id, "B car", "Kia", "Sportage", 2020, 20000, 0, "draft", "2026-01-02T00:00:00Z", "2026-01-02T00:00:00Z");
    const res = await call(h.env, `/api/dealer/cars?dealer=${b.dealer.id}`, { cookie: a.cookie });
    const body = (await res.json()) as { cars: unknown[] };
    expect(body.cars).toEqual([]);
  });

  it("refuses every dealer route without a session", async () => {
    expect((await call(h.env, "/api/dealer/cars")).status).toBe(401);
    expect((await call(h.env, "/api/me")).status).toBe(401);
    expect((await call(h.env, "/api/dealer/cars", { cookie: "veyera_session=forged-token" })).status).toBe(401);
  });

  it("stops accepting a session after it expires", async () => {
    const a = await signup(h.env, "a@example.com", "Dealer A");
    const token = a.cookie.split("=")[1];
    const { createHash } = await import("node:crypto");
    const id = createHash("sha256").update(token).digest("hex");
    h.raw.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").run("2020-01-01T00:00:00Z", id);
    expect((await call(h.env, "/api/me", { cookie: a.cookie })).status).toBe(401);
  });

  it("kills the session on logout", async () => {
    const a = await signup(h.env, "a@example.com", "Dealer A");
    expect((await call(h.env, "/api/me", { cookie: a.cookie })).status).toBe(200);
    const out = await call(h.env, "/api/auth/logout", { method: "POST", cookie: a.cookie });
    expect(out.status).toBe(200);
    expect(out.headers.get("set-cookie") ?? "").toContain("Max-Age=0");
    expect((await call(h.env, "/api/me", { cookie: a.cookie })).status).toBe(401);
  });
});
