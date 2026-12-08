import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup } from "./harness";

const KEY = "test-cleanup-key";

async function signup(env: { DB: D1Database; SECURE_COOKIES: string }, email: string, name: string) {
  const res = await worker.fetch(
    new Request("https://veyera.test/api/auth/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, name, password: "correct horse battery" }),
    }),
    env as never,
  );
  return { status: res.status, cookie: cookieOf(res) };
}

function cleanup(env: { DB: D1Database; SECURE_COOKIES: string; CLEANUP_KEY?: string }, key?: string) {
  const headers: Record<string, string> = {};
  if (key) headers["x-cleanup-key"] = key;
  return worker.fetch(new Request("https://veyera.test/__cleanup", { method: "POST", headers }), env as never);
}

describe("temporary cleanup route", () => {
  it("is invisible when no key is configured", async () => {
    const h = setup();
    expect((await cleanup(h.env)).status).toBe(404);
    expect((await cleanup(h.env, KEY)).status).toBe(404);
  });

  it("refuses a wrong or missing key", async () => {
    const h = setup();
    const env = { ...h.env, CLEANUP_KEY: KEY };
    expect((await cleanup(env)).status).toBe(404);
    expect((await cleanup(env, "wrong")).status).toBe(404);
  });

  it("deletes the self-test dealers, their cars and photos, and leaves other dealers alone", async () => {
    const h = setup();
    const env = { ...h.env, CLEANUP_KEY: KEY };
    const keep = await signup(env, "real@example.com", "Pearcy Motors");
    await signup(env, "photo-check@veyera.test", "Caspian Motors");
    await signup(env, "dash-check@veyera.test", "Veyera Test Motors");
    const cars = (await (await call(env, "/api/dealer/cars", { cookie: keep.cookie })).json()) as {
      cars: Array<{ id: string }>;
    };
    expect(cars.cars).toHaveLength(0);

    const res = await cleanup(env, KEY);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { deleted: Record<string, number>; ids: string[] };
    expect(body.ids).toHaveLength(2);
    expect(body.deleted.dealers).toBe(2);
    expect(body.deleted.sessions).toBe(2);

    expect((await call(env, "/d/caspian-motors")).status).toBe(404);
    expect((await call(env, "/d/veyera-test-motors")).status).toBe(404);
    expect((await call(env, "/dashboard", { cookie: keep.cookie })).status).toBe(200);
    const again = (await cleanup(env, KEY).then((r) => r.json())) as { deleted: Record<string, number> };
    expect(again.deleted.dealers).toBe(0);
  });
});
