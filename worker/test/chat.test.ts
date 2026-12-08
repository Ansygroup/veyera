import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup, type Env, type Harness } from "./harness";

const IFRAME = "https://chatora.us.ci/embed/demo-workspace";
const SNIPPET = '<script src="https://chatora.us.ci/widget.js" data-workspace="demo"></script>';

async function postForm(env: Env, path: string, fields: Record<string, string>, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(
    new Request(`https://veyera.test${path}`, { method: "POST", headers, body: new URLSearchParams(fields).toString() }),
    env as never,
  );
}

async function dealer(env: Env, email = "a@example.com", name = "Caspian Motors") {
  const res = await postForm(env, "/signup", { email, name, password: "correct horse battery", code: "test-code" });
  return cookieOf(res);
}

async function connect(env: Env, cookie: string, key = IFRAME) {
  const res = await postForm(env, "/chat", { chatora_key: key, chatora_on: "on" }, cookie);
  expect(res.status).toBe(303);
}

async function addCar(env: Env, cookie: string, fields: Record<string, string>) {
  const res = await postForm(env, "/dashboard/cars", { ...fields, status: "published" }, cookie);
  expect(res.status).toBe(303);
}

const message = (res: Response) => decodeURIComponent(res.headers.get("location") ?? "");

describe("showroom chat and leads", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("shows no chat at all until the dealer connects one", async () => {
    const cookie = await dealer(h.env);
    await postForm(h.env, "/brand", { whatsapp: "+201000000000" }, cookie);
    for (const path of ["", "/cars", "/about", "/contact"]) {
      const page = await (await call(h.env, `/d/caspian-motors${path}`)).text();
      expect(page).not.toContain("chatOpen");
      expect(page).not.toContain('id="chatPanel"');
    }
    const home = await (await call(h.env, "/d/caspian-motors")).text();
    expect(home).toContain("wa.me/201000000000");
  });

  it("needs a session to reach the chat settings and a code before switching it on", async () => {
    const anon = await call(h.env, "/chat");
    expect(anon.status).toBe(303);
    expect(anon.headers.get("location")).toBe("/login");
    const cookie = await dealer(h.env);
    const on = await postForm(h.env, "/chat", { chatora_on: "on" }, cookie);
    expect(message(on)).toContain("كود الشات");
    expect((await call(h.env, "/d/caspian-motors")).text()).resolves.not.toContain("chatOpen");
  });

  it("puts the chat panel on every page once connected", async () => {
    const cookie = await dealer(h.env);
    await connect(h.env, cookie);
    for (const path of ["", "/cars", "/about", "/contact"]) {
      const page = await (await call(h.env, `/d/caspian-motors${path}`)).text();
      expect(page).toContain('id="chatOpen"');
      expect(page).toContain("اسأل المعرض");
      expect(page).toContain(IFRAME);
      expect(page).toContain('action="/d/caspian-motors/lead"');
    }
    const snippet = await dealer(h.env, "b@example.com", "Pearcy Motors");
    await connect(h.env, snippet, SNIPPET);
    expect(await (await call(h.env, "/d/pearcy-motors")).text()).toContain("widget.js");
  });

  it("saves a visitor's name and number, counts it as new, then marks it seen", async () => {
    const cookie = await dealer(h.env);
    await addCar(h.env, cookie, { title: "Kia Sportage 2022", price: "1250000", year: "2022" });

    const res = await postForm(h.env, "/d/caspian-motors/lead", {
      name: "أحمد",
      phone: "01012345678",
      car: "Kia Sportage 2022",
      path: "/d/caspian-motors/cars",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/d/caspian-motors/cars?lead=1");

    const dash = await (await call(h.env, "/dashboard", { cookie })).text();
    expect(dash).toContain("1 جديد");
    expect(dash).toContain("أحمد");

    const leads = await (await call(h.env, "/leads", { cookie })).text();
    expect(leads).toContain("أحمد");
    expect(leads).toContain("01012345678");
    expect(leads).toContain("Kia Sportage 2022");
    expect(leads).toContain("wa.me/01012345678");
    expect(leads).toContain("tel:01012345678");

    const after = await (await call(h.env, "/dashboard", { cookie })).text();
    expect(after).toContain("0 جديد");
  });

  it("refuses a lead with no name or a phone that is not a phone", async () => {
    const cookie = await dealer(h.env);
    const noName = await postForm(h.env, "/d/caspian-motors/lead", { name: "أ", phone: "01012345678" });
    expect(message(noName)).toContain("lead=err-name");
    const badPhone = await postForm(h.env, "/d/caspian-motors/lead", { name: "أحمد", phone: "abc" });
    expect(message(badPhone)).toContain("lead=err-phone");
    expect(await (await call(h.env, "/leads", { cookie })).text()).toContain("لسه مفيش عملاء");
  });

  it("recommends only real stock: nothing when the showroom is empty", async () => {
    await dealer(h.env);
    const res = await call(h.env, "/d/caspian-motors/match?budget=1000000");
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const body = (await res.json()) as { count: number; cars: unknown[] };
    expect(body.count).toBe(0);
    expect(body.cars).toEqual([]);

    const cookie = await dealer(h.env, "b@example.com", "Pearcy Motors");
    await postForm(h.env, "/brand", { whatsapp: "+201000000000" }, cookie);
    await connect(h.env, cookie);
    const panel = await (await call(h.env, "/d/pearcy-motors")).text();
    expect(panel).toContain("مش عايز تسيب رقمك؟");
    expect(panel).toContain("wa.me/201000000000");
  });

  it("recommends the one car that fits and never a car over budget or unpublished", async () => {
    const cookie = await dealer(h.env);
    await addCar(h.env, cookie, { title: "Kia Sportage 2022", price: "900000", year: "2022" });
    await addCar(h.env, cookie, { title: "Mercedes C180", price: "2400000", year: "2020" });
    await postForm(h.env, "/dashboard/cars", { title: "مسودة", price: "500000" }, cookie);

    const tight = (await (await call(h.env, "/d/caspian-motors/match?budget=1000000")).json()) as {
      count: number;
      cars: Array<{ title: string; price: number }>;
    };
    expect(tight.count).toBe(1);
    expect(tight.cars[0].title).toBe("Kia Sportage 2022");
    expect(tight.cars[0].price).toBe(900000);

    const all = (await (await call(h.env, "/d/caspian-motors/match")).json()) as {
      count: number;
      cars: Array<{ title: string }>;
    };
    expect(all.count).toBe(2);
    expect(all.cars.map((c) => c.title)).not.toContain("مسودة");
  });
});
