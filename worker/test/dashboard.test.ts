import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup, type Env, type Harness } from "./harness";

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 5, 6, 7, 8]);

/** POSTs an urlencoded form the way the browser does. */
async function postForm(env: Env, path: string, fields: Record<string, string>, cookie?: string) {
  const body = new URLSearchParams(fields).toString();
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(new Request(`https://veyera.test${path}`, { method: "POST", headers, body }), env as never);
}

async function postPhoto(env: Env, path: string, cookie: string, bytes = PHOTO, type = "image/jpeg") {
  const data = new FormData();
  data.set("photo", new File([bytes], "car.jpg", { type }));
  return worker.fetch(new Request(`https://veyera.test${path}`, { method: "POST", headers: { cookie }, body: data }), env as never);
}

async function signupForm(env: Env, email: string, name: string, password = "correct horse battery") {
  const res = await postForm(env, "/signup", { email, name, password, code: "test-code" });
  expect(res.status).toBe(303);
  return { cookie: cookieOf(res), location: res.headers.get("location") };
}

describe("dealer dashboard", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("sends a visitor without a session to the login page", async () => {
    const root = await call(h.env, "/");
    expect(root.status).toBe(303);
    expect(root.headers.get("location")).toBe("/login");
    const dash = await call(h.env, "/dashboard");
    expect(dash.status).toBe(303);
    expect(dash.headers.get("location")).toBe("/login");
    const login = await call(h.env, "/login");
    expect(login.status).toBe(200);
    const html = await login.text();
    expect(html).toContain("تسجيل الدخول");
    expect(html).toContain('action="/login"');
  });

  it("signs a dealer up from the form and lands on the dashboard", async () => {
    const res = await postForm(h.env, "/signup", {
      email: "owner@example.com",
      name: "Caspian Motors",
      password: "correct horse battery",
      code: "test-code",
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/dashboard");
    const cookie = cookieOf(res);
    expect(cookie).toMatch(/^veyera_session=/);

    const dash = await call(h.env, "/dashboard", { cookie });
    expect(dash.status).toBe(200);
    const html = await dash.text();
    expect(html).toContain("Caspian Motors");
    expect(html).toContain("لسه مضفتش عربيات");
  });

  it("rejects a wrong password and a duplicate signup without signing anyone in", async () => {
    await signupForm(h.env, "owner@example.com", "Caspian Motors");
    const dup = await postForm(h.env, "/signup", {
      email: "owner@example.com",
      name: "Another Dealer",
      password: "correct horse battery",
      code: "test-code",
    });
    expect(dup.status).toBe(409);
    expect(dup.headers.get("set-cookie")).toBeNull();

    const bad = await postForm(h.env, "/login", { email: "owner@example.com", password: "wrong password" });
    expect(bad.status).toBe(401);
    expect(await bad.text()).toContain("الإيميل أو الباسورد غلط");
    expect(bad.headers.get("set-cookie")).toBeNull();
  });

  it("adds a car from the dashboard and shows it there", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    const created = await postForm(
      h.env,
      "/dashboard/cars",
      {
        title: "Kia Sportage",
        make: "Kia",
        model: "Sportage",
        year: "2022",
        price: "1250000",
        mileage: "18000",
        status: "draft",
        notes: "وارد الخارج",
      },
      cookie,
    );
    expect(created.status).toBe(303);
    expect(created.headers.get("location")).toContain("ok=");

    const html = await (await call(h.env, "/dashboard", { cookie })).text();
    expect(html).toContain("Kia Sportage");
    expect(html).toContain("1,250,000");
    expect(html).toContain("مسودة");
  });

  it("publishes from the dashboard so the car reaches the public page", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    await postForm(h.env, "/dashboard/cars", { title: "Kia Sportage", year: "2022", price: "1250000" }, cookie);
    const cars = (await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as { cars: Array<{ id: string }> };
    const carId = cars.cars[0].id;

    const patched = await postForm(h.env, `/dashboard/cars/${carId}`, { status: "published" }, cookie);
    expect(patched.status).toBe(303);

    const publicPage = await (await call(h.env, "/d/caspian-motors")).text();
    expect(publicPage).toContain("Kia Sportage");
    expect(publicPage).toContain("1,250,000");
  });

  it("uploads a photo from the dashboard and removes it again", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    await postForm(
      h.env,
      "/dashboard/cars",
      { title: "Kia Sportage", year: "2022", price: "1250000", status: "published" },
      cookie,
    );
    const cars = (await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as { cars: Array<{ id: string }> };
    const carId = cars.cars[0].id;

    const up = await postPhoto(h.env, `/dashboard/cars/${carId}/photos`, cookie);
    expect(up.status).toBe(303);
    const dashHtml = await (await call(h.env, "/dashboard", { cookie })).text();
    const photoId = /\/media\/(ph_[A-Za-z0-9_-]+)/.exec(dashHtml)?.[1];
    expect(photoId).toBeTruthy();
    expect((await call(h.env, `/media/${photoId}`)).status).toBe(200);

    const del = await postForm(h.env, `/dashboard/cars/${carId}/photos/${photoId}/delete`, {}, cookie);
    expect(del.status).toBe(303);
    expect((await call(h.env, `/media/${photoId}`)).status).toBe(404);
  });

  it("refuses a photo that is not an image", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    await postForm(h.env, "/dashboard/cars", { title: "Kia Sportage", year: "2022", price: "1250000" }, cookie);
    const cars = (await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as { cars: Array<{ id: string }> };
    const res = await postPhoto(h.env, `/dashboard/cars/${cars.cars[0].id}/photos`, cookie, PHOTO, "text/html");
    expect(res.status).toBe(415);
  });

  it("deletes a car from the dashboard", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    await postForm(
      h.env,
      "/dashboard/cars",
      { title: "Kia Sportage", year: "2022", price: "1250000", status: "published" },
      cookie,
    );
    const cars = (await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as { cars: Array<{ id: string }> };
    const carId = cars.cars[0].id;

    const del = await postForm(h.env, `/dashboard/cars/${carId}/delete`, {}, cookie);
    expect(del.status).toBe(303);
    expect(await (await call(h.env, "/dashboard", { cookie })).text()).toContain("لسه مضفتش عربيات");
    expect(await (await call(h.env, "/d/caspian-motors")).text()).not.toContain("Kia Sportage");
  });

  it("keeps one dealer out of another dealer's dashboard actions", async () => {
    const a = await signupForm(h.env, "a@example.com", "Caspian Motors");
    const b = await signupForm(h.env, "b@example.com", "Pearcy Motors");
    await postForm(h.env, "/dashboard/cars", { title: "Secret Car", year: "2022", price: "500000" }, a.cookie);
    const cars = (await (await call(h.env, "/api/dealer/cars", { cookie: a.cookie })).json()) as { cars: Array<{ id: string }> };
    const carId = cars.cars[0].id;

    const patch = await postForm(h.env, `/dashboard/cars/${carId}`, { title: "Stolen" }, b.cookie);
    expect(patch.status).toBe(404);
    const del = await postForm(h.env, `/dashboard/cars/${carId}/delete`, {}, b.cookie);
    expect(del.status).toBe(404);
    const photo = await postPhoto(h.env, `/dashboard/cars/${carId}/photos`, b.cookie);
    expect(photo.status).toBe(404);

    const still = await (await call(h.env, "/dashboard", { cookie: a.cookie })).text();
    expect(still).toContain("Secret Car");
    expect(still).not.toContain("Stolen");
  });

  it("logs out and forgets the session", async () => {
    const { cookie } = await signupForm(h.env, "owner@example.com", "Caspian Motors");
    const out = await postForm(h.env, "/logout", {}, cookie);
    expect(out.status).toBe(303);
    expect(out.headers.get("location")).toBe("/login");
    const after = await call(h.env, "/dashboard", { cookie });
    expect(after.status).toBe(303);
    expect(after.headers.get("location")).toBe("/login");
  });
});
