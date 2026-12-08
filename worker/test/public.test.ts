import { beforeEach, describe, expect, it } from "vitest";
import { call, setup, signup, type Harness } from "./harness";

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]);

async function addCar(h: Harness, cookie: string, body: Record<string, unknown>) {
  const res = await call(h.env, "/api/dealer/cars", { body, cookie });
  expect(res.status).toBe(201);
  return ((await res.json()) as { car: { id: string } }).car;
}

async function publish(h: Harness, cookie: string, carId: string) {
  const res = await call(h.env, `/api/dealer/cars/${carId}`, {
    method: "PATCH",
    body: { status: "published" },
    cookie,
  });
  expect(res.status).toBe(200);
}

describe("public showroom", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("shows only the cars the dealer published", async () => {
    const a = await signup(h.env, "a@example.com", "Caspian Auto");
    const shown = await addCar(h, a.cookie, { title: "Kia Sportage", price: 850000, year: 2021, mileage: 42000 });
    const hidden = await addCar(h, a.cookie, { title: "Draft Car", price: 100000 });
    await publish(h, a.cookie, shown.id);

    const page = await call(h.env, `/d/${a.dealer.slug}`);
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("Kia Sportage");
    expect(html).not.toContain("Draft Car");
    expect(html).toContain("850,000");
    expect(html).toContain("Caspian Auto");

    const api = await call(h.env, `/api/public/dealer/${a.dealer.slug}`);
    expect(api.status).toBe(200);
    const body = (await api.json()) as { dealer: { slug: string }; cars: Array<{ id: string; title: string }> };
    expect(body.dealer.slug).toBe(a.dealer.slug);
    expect(body.cars.map((c) => c.title)).toEqual(["Kia Sportage"]);
    expect(body.cars[0].id).toBe(shown.id);
    expect(body.cars[0]).not.toHaveProperty("dealer_id");
    expect(hidden.id).not.toBe(shown.id);
  });

  it("answers 404 for a slug that does not exist", async () => {
    const page = await call(h.env, "/d/nobody-here");
    expect(page.status).toBe(404);
    expect(page.headers.get("content-type")).toContain("text/html");
    expect(await page.text()).toContain("الصفحة مش موجودة");

    const api = await call(h.env, "/api/public/dealer/nobody-here");
    expect(api.status).toBe(404);
  });

  it("never mixes one dealer's cars into another dealer's page", async () => {
    const a = await signup(h.env, "a@example.com", "Caspian Auto");
    const b = await signup(h.env, "b@example.com", "Pearcy Motors");
    const carA = await addCar(h, a.cookie, { title: "Car Of Caspian" });
    const carB = await addCar(h, b.cookie, { title: "Car Of Pearcy" });
    await publish(h, a.cookie, carA.id);
    await publish(h, b.cookie, carB.id);

    const pageA = await (await call(h.env, `/d/${a.dealer.slug}`)).text();
    expect(pageA).toContain("Car Of Caspian");
    expect(pageA).not.toContain("Car Of Pearcy");

    const pageB = await (await call(h.env, `/d/${b.dealer.slug}`)).text();
    expect(pageB).toContain("Car Of Pearcy");
    expect(pageB).not.toContain("Car Of Caspian");
  });

  it("puts a published car's photo on the page and serves it", async () => {
    const a = await signup(h.env, "a@example.com", "Caspian Auto");
    const car = await addCar(h, a.cookie, { title: "Photo Car" });
    await publish(h, a.cookie, car.id);
    const up = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: a.cookie,
    });
    const photo = ((await up.json()) as { photo: { id: string } }).photo;

    const html = await (await call(h.env, `/d/${a.dealer.slug}`)).text();
    expect(html).toContain(`/media/${photo.id}`);
    const media = await call(h.env, `/media/${photo.id}`);
    expect(media.status).toBe(200);
    expect(new Uint8Array(await media.arrayBuffer())).toEqual(PHOTO);
  });

  it("escapes anything a dealer typed into the page", async () => {
    const a = await signup(h.env, "a@example.com", "<script>alert(1)</script> Motors");
    const car = await addCar(h, a.cookie, { title: "<img src=x onerror=alert(1)>" });
    await publish(h, a.cookie, car.id);
    const html = await (await call(h.env, `/d/${a.dealer.slug}`)).text();
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("<img src=x onerror=alert(1)>");
    expect(html).toContain("&lt;script&gt;");
  });
});
