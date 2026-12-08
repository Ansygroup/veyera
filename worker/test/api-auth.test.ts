import { beforeEach, describe, expect, it } from "vitest";
import { call, cookieOf, setup, signup, TEST_CODE, type Harness } from "./harness";

const ACCOUNT = { email: "a@example.com", name: "Caspian Motors", password: "correct horse battery", city: "الجيزة" };

describe("dealer accounts over the API the template calls", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("opens an account with the invite code and keeps the dealer signed in", async () => {
    const res = await call(h.env, "/api/dealer/register", { body: { ...ACCOUNT, code: TEST_CODE } });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { dealer: { slug: string; name: string; city: string } };
    expect(body.dealer.slug).toBe("caspian-motors");
    expect(body.dealer.name).toBe("Caspian Motors");
    const me = await call(h.env, "/api/dealer/me", { cookie: cookieOf(res) });
    expect(me.status).toBe(200);
    expect(((await me.json()) as { dealer: { email: string } }).dealer.email).toBe(ACCOUNT.email);
  });

  it("closes signup without the right invite code", async () => {
    const wrong = await call(h.env, "/api/dealer/register", { body: { ...ACCOUNT, code: "nope" } });
    expect(wrong.status).toBe(403);
    const none = await call(h.env, "/api/dealer/register", { body: ACCOUNT });
    expect(none.status).toBe(403);
  });

  it("refuses a second account on the same email", async () => {
    await signup(h.env, ACCOUNT.email, ACCOUNT.name);
    const again = await call(h.env, "/api/dealer/register", { body: { ...ACCOUNT, code: TEST_CODE } });
    expect(again.status).toBe(409);
  });

  it("signs in with the right password only", async () => {
    await signup(h.env, ACCOUNT.email, ACCOUNT.name, ACCOUNT.password);
    const bad = await call(h.env, "/api/dealer/login", { body: { email: ACCOUNT.email, password: "wrong password" } });
    expect(bad.status).toBe(401);
    const good = await call(h.env, "/api/dealer/login", { body: { email: ACCOUNT.email, password: ACCOUNT.password } });
    expect(good.status).toBe(200);
    expect(cookieOf(good)).toContain("=");
  });

  it("answers 401 instead of somebody else's data when there is no session", async () => {
    for (const path of ["/api/dealer/me", "/api/dealer/cars", "/api/dealer/leads"]) {
      expect((await call(h.env, path)).status).toBe(401);
    }
  });

  it("signs out and forgets the session", async () => {
    const { cookie } = await signup(h.env, ACCOUNT.email, ACCOUNT.name);
    expect((await call(h.env, "/api/dealer/logout", { method: "POST", cookie })).status).toBe(200);
    expect((await call(h.env, "/api/dealer/me", { cookie })).status).toBe(401);
  });
});
