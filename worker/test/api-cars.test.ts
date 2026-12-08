import { beforeEach, describe, expect, it } from "vitest";
import { call, setup, signup, type Harness } from "./harness";

const CAR = {
  make: "Kia",
  model: "Sportage",
  year: 2022,
  price: 1_250_000,
  mileage: 18_000,
  fuel: "Petrol",
  gearbox: "Automatic",
  body: "SUV",
  color: "White",
  description: "عربية بحالة الزيرو",
  status: "available",
};

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

async function addCar(h: Harness, cookie: string, body: Record<string, unknown> = CAR) {
  const res = await call(h.env, "/api/dealer/cars", { body, cookie });
  expect(res.status).toBe(201);
  return ((await res.json()) as { car: { id: string } }).car;
}

describe("cars over the API the template calls", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("takes the dashboard's car form and gives the car back in the template's shape", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    const car = await addCar(h, cookie);
    const list = await call(h.env, "/api/dealer/cars", { cookie });
    const body = (await list.json()) as { cars: Array<Record<string, unknown>> };
    expect(body.cars).toHaveLength(1);
    expect(body.cars[0]).toMatchObject({
      id: car.id,
      make: "Kia",
      model: "Sportage",
      year: 2022,
      price: 1_250_000,
      mileage: 18_000,
      fuel: "Petrol",
      gearbox: "Automatic",
      body: "SUV",
      color: "White",
      description: "عربية بحالة الزيرو",
      status: "available",
      images: [],
    });
  });

  it("keeps one dealer's cars away from another dealer", async () => {
    const a = await signup(h.env, "a@example.com", "Caspian Motors");
    const b = await signup(h.env, "b@example.com", "Nile Cars");
    const car = await addCar(h, a.cookie);
    expect(((await (await call(h.env, "/api/dealer/cars", { cookie: b.cookie })).json()) as { cars: unknown[] }).cars).toHaveLength(0);
    expect((await call(h.env, `/api/dealer/cars/${car.id}`, { method: "PATCH", body: { price: 1 }, cookie: b.cookie })).status).toBe(404);
    expect((await call(h.env, `/api/dealer/cars/${car.id}`, { method: "DELETE", cookie: b.cookie })).status).toBe(404);
  });

  it("patches one field and leaves the rest alone", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    const car = await addCar(h, cookie);
    const res = await call(h.env, `/api/dealer/cars/${car.id}`, { method: "PATCH", body: { price: 1_100_000 }, cookie });
    expect(res.status).toBe(200);
    const patched = ((await res.json()) as { car: Record<string, unknown> }).car;
    expect(patched.price).toBe(1_100_000);
    expect(patched.make).toBe("Kia");
    expect(patched.description).toBe("عربية بحالة الزيرو");
  });

  it("refuses a car with no make or a price that is not a whole number", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    expect((await call(h.env, "/api/dealer/cars", { body: { ...CAR, make: "" }, cookie })).status).toBe(400);
    expect((await call(h.env, "/api/dealer/cars", { body: { ...CAR, price: 1500.5 }, cookie })).status).toBe(400);
  });

  it("stores a photo, serves its bytes, and removes it", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    const car = await addCar(h, cookie);
    const form = new FormData();
    form.append("images", new File([PHOTO], "car.jpg", { type: "image/jpeg" }));
    const up = await call(h.env, `/api/dealer/cars/${car.id}/images`, { method: "POST", form, cookie });
    expect(up.status).toBe(201);
    const { images } = (await up.json()) as { images: { id: string; url: string }[] };
    expect(images).toHaveLength(1);
    const bytes = await call(h.env, images[0].url);
    expect(bytes.status).toBe(200);
    expect(bytes.headers.get("content-type")).toBe("image/jpeg");
    const cars = ((await (await call(h.env, "/api/dealer/cars", { cookie })).json()) as { cars: { images: { id: string }[] }[] }).cars;
    expect(cars[0].images[0].id).toBe(images[0].id);
    expect((await call(h.env, `/api/dealer/images/${images[0].id}`, { method: "DELETE", cookie })).status).toBe(200);
    expect((await call(h.env, images[0].url)).status).toBe(404);
  });

  it("imports a pasted list and reports the lines it could not read", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    const res = await call(h.env, "/api/dealer/import", {
      body: {
        rows: [
          { year: 2022, make: "Kia", model: "Sportage", price: 1_250_000, mileage: 18_000 },
          { year: 2018, make: "", model: "C-Class", price: 2_400_000, mileage: 31_000 },
        ],
      },
      cookie,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { inserted: number; skipped: { line: number }[] };
    expect(body.inserted).toBe(1);
    expect(body.skipped).toHaveLength(1);
    expect(body.skipped[0].line).toBe(2);
  });

  it("deletes a car and its photos", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    const car = await addCar(h, cookie);
    const form = new FormData();
    form.append("images", new File([PHOTO], "car.jpg", { type: "image/jpeg" }));
    const up = await call(h.env, `/api/dealer/cars/${car.id}/images`, { method: "POST", form, cookie });
    const { images } = (await up.json()) as { images: { url: string }[] };
    expect((await call(h.env, `/api/dealer/cars/${car.id}`, { method: "DELETE", cookie })).status).toBe(200);
    expect((await call(h.env, images[0].url)).status).toBe(404);
  });
});
