import { describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup, type Env } from "./harness";

const OLD = "correct horse battery";
const NEW = "a much better passphrase";

async function post(env: Env, path: string, fields: Record<string, string>, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(
    new Request(`https://veyera.test${path}`, { method: "POST", headers, body: new URLSearchParams(fields).toString() }),
    env as never,
  );
}

async function signup(env: Env, email = "owner@example.com") {
  const res = await post(env, "/signup", { email, name: "Caspian Motors", password: OLD, code: "test-code" });
  expect(res.status).toBe(303);
  return cookieOf(res);
}

async function login(env: Env, password: string, email = "owner@example.com") {
  return post(env, "/login", { email, password });
}

const message = (res: Response) => decodeURIComponent(res.headers.get("location") ?? "");

describe("changing the password", () => {
  it("sends a visitor without a session to the login page", async () => {
    const h = setup();
    const res = await call(h.env, "/account");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/login");
    const post1 = await post(h.env, "/account", { current: OLD, next: NEW, confirm: NEW });
    expect(post1.headers.get("location")).toBe("/login");
  });

  it("shows the form to a signed-in dealer", async () => {
    const h = setup();
    const cookie = await signup(h.env);
    const res = await call(h.env, "/account", { cookie });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("الباسورد القديم");
    expect(html).toContain('action="/account"');
    const dash = await (await call(h.env, "/dashboard", { cookie })).text();
    expect(dash).toContain('href="/account"');
  });

  it("refuses a wrong old password and leaves the password alone", async () => {
    const h = setup();
    const cookie = await signup(h.env);
    const res = await post(h.env, "/account", { current: "not my password", next: NEW, confirm: NEW }, cookie);
    expect(res.status).toBe(303);
    expect(message(res)).toContain("الباسورد القديم غلط");
    expect((await login(h.env, OLD)).status).toBe(303);
    expect((await login(h.env, NEW)).status).toBe(401);
  });

  it("refuses a short new password and a mismatched confirmation", async () => {
    const h = setup();
    const cookie = await signup(h.env);
    const short = await post(h.env, "/account", { current: OLD, next: "short", confirm: "short" }, cookie);
    expect(message(short)).toContain("10 حروف");
    const mismatch = await post(h.env, "/account", { current: OLD, next: NEW, confirm: NEW + "x" }, cookie);
    expect(message(mismatch)).toContain("مش زي بعض");
    expect((await login(h.env, OLD)).status).toBe(303);
  });

  it("changes the password: the old one stops working, the new one signs in", async () => {
    const h = setup();
    const cookie = await signup(h.env);
    const res = await post(h.env, "/account", { current: OLD, next: NEW, confirm: NEW }, cookie);
    expect(res.status).toBe(303);
    expect(message(res)).toContain("الباسورد اتغير");
    expect((await login(h.env, OLD)).status).toBe(401);
    expect((await login(h.env, NEW)).status).toBe(303);
  });

  it("closes the dealer's other sessions and keeps the current one", async () => {
    const h = setup();
    const first = await signup(h.env);
    const second = cookieOf(await login(h.env, OLD));
    expect(second).not.toBe(first);
    expect((await call(h.env, "/dashboard", { cookie: first })).status).toBe(200);

    const res = await post(h.env, "/account", { current: OLD, next: NEW, confirm: NEW }, second);
    expect(message(res)).toContain("جلسة");

    const stale = await call(h.env, "/dashboard", { cookie: first });
    expect(stale.status).toBe(303);
    expect(stale.headers.get("location")).toBe("/login");
    expect((await call(h.env, "/dashboard", { cookie: second })).status).toBe(200);
  });
});
