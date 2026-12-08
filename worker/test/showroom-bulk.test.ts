import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup, type Env, type Harness } from "./harness";

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7, 6]);

async function postForm(env: Env, path: string, fields: Record<string, string>, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(
    new Request(`https://veyera.test${path}`, { method: "POST", headers, body: new URLSearchParams(fields).toString() }),
    env as never,
  );
}

async function postPhoto(env: Env, carId: string, cookie: string) {
  const data = new FormData();
  data.set("photo", new File([PHOTO], "car.jpg", { type: "image/jpeg" }));
  return worker.fetch(
    new Request(`https://veyera.test/dashboard/cars/${carId}/photos`, { method: "POST", headers: { cookie }, body: data }),
    env as never,
  );
}

const cars = [
  { title: "Kia Sportage 2022", make: "Kia", model: "Sportage", year: "2022", price: "1250000", mileage: "18000" },
  { title: "Toyota Corolla 2021", make: "Toyota", model: "Corolla", year: "2021", price: "890000", mileage: "42000" },
  { title: "Mercedes C180 2020", make: "Mercedes", model: "C180", year: "2020", price: "2400000", mileage: "31000" },
];

describe("a new dealer filling their showroom", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("puts three cars with prices and photos on the public page as soon as they are published", async () => {
    const signup = await postForm(h.env, "/signup", {
      email: "fresh@example.com",
      name: "Fresh Motors",
      password: "correct horse battery",
      code: "test-code",
    });
    expect(signup.status).toBe(303);
    const cookie = cookieOf(signup);

    for (const car of cars) {
      const added = await postForm(h.env, "/dashboard/cars", { ...car, status: "published" }, cookie);
      expect(added.status).toBe(303);
    }

    const listed = (await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as {
      cars: Array<{ id: string; title: string }>;
    };
    expect(listed.cars).toHaveLength(3);
    for (const car of listed.cars) {
      expect((await postPhoto(h.env, car.id, cookie)).status).toBe(303);
    }

    const page = await call(h.env, "/d/fresh-motors");
    expect(page.status).toBe(200);
    const html = await page.text();
    for (const car of cars) {
      expect(html).toContain(car.title);
    }
    expect(html).toContain("1,250,000");
    expect(html).toContain("890,000");
    expect(html).toContain("2,400,000");
    expect(html.match(/<img /g) ?? []).toHaveLength(3);
    expect(html).toContain("3 عربية معروضة");

    const api = (await (await call(h.env, "/api/public/dealer/fresh-motors")).json()) as {
      cars: Array<{ title: string; photos: unknown[] }>;
    };
    expect(api.cars).toHaveLength(3);
    for (const car of api.cars) expect(car.photos).toHaveLength(1);

    const dash = await (await call(h.env, "/dashboard", { cookie })).text();
    expect(dash).toContain("عربياتك (3)");
  });

  it("keeps a draft car off the public page until it is published", async () => {
    const signup = await postForm(h.env, "/signup", {
      email: "draft@example.com",
      name: "Draft Motors",
      password: "correct horse battery",
      code: "test-code",
    });
    const cookie = cookieOf(signup);
    await postForm(h.env, "/dashboard/cars", { ...cars[0], status: "draft" }, cookie);
    const page = await (await call(h.env, "/d/draft-motors")).text();
    expect(page).not.toContain(cars[0].title);
    expect(page).toContain("المعرض لسه مضافش عربيات");
  });
});
