import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup } from "./harness";

const CODE = "open-sesame-42";

async function form(env: { DB: D1Database; SECURE_COOKIES: string; SIGNUP_CODE: string }, fields: Record<string, string>) {
  return worker.fetch(
    new Request("https://veyera.test/signup", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
    env as never,
  );
}

const person = { email: "owner@example.com", name: "Caspian Motors", password: "correct horse battery" };

describe("invite code on signup", () => {
  it("asks for the code on the signup page", async () => {
    const h = setup();
    const html = await (await call(h.env, "/signup")).text();
    expect(html).toContain('name="code"');
    expect(html).toContain("كود الدعوة");
    const login = await (await call(h.env, "/login")).text();
    expect(login).not.toContain('name="code"');
  });

  it("refuses a wrong or missing code and creates nothing", async () => {
    const h = setup();
    const env = { ...h.env, SIGNUP_CODE: CODE };
    const missing = await form(env, person);
    expect(missing.status).toBe(403);
    expect(await missing.text()).toContain("كود الدعوة غلط أو ناقص");
    expect(missing.headers.get("set-cookie")).toBeNull();
    const wrong = await form(env, { ...person, code: "nope" });
    expect(wrong.status).toBe(403);
    const api = await call(env, "/api/auth/signup", { body: { ...person, code: "nope" } });
    expect(api.status).toBe(403);
    const apiNoCode = await call(env, "/api/auth/signup", { body: person });
    expect(apiNoCode.status).toBe(403);
    const login = await call(env, "/api/auth/login", { body: { email: person.email, password: person.password } });
    expect(login.status).toBe(401);
  });

  it("lets a dealer in with the right code", async () => {
    const h = setup();
    const env = { ...h.env, SIGNUP_CODE: CODE };
    const ok = await form(env, { ...person, code: CODE });
    expect(ok.status).toBe(303);
    expect(ok.headers.get("location")).toBe("/dashboard");
    const dash = await call(env, "/dashboard", { cookie: cookieOf(ok) });
    expect(dash.status).toBe(200);
    const api = await call(env, "/api/auth/signup", {
      body: { email: "second@example.com", name: "Pearcy Motors", password: "another long password", code: CODE },
    });
    expect(api.status).toBe(201);
  });

  it("stays shut when the deployment sets no code", async () => {
    const h = setup();
    const env = { DB: h.env.DB, SECURE_COOKIES: "0", SIGNUP_CODE: "" };
    const res = await form(env, { ...person, code: "" });
    expect(res.status).toBe(403);
    const api = await call(env, "/api/auth/signup", { body: { ...person, code: "" } });
    expect(api.status).toBe(403);
  });
});
