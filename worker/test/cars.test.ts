import { beforeEach, describe, expect, it } from "vitest";
import { call, setup, signup, type Harness } from "./harness";

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

function dealer(h: Harness, email: string, name: string) {
  return signup(h.env, email, name);
}

async function newCar(h: Harness, cookie: string, body: Record<string, unknown> = { title: "Toyota Corolla 2020" }) {
  const res = await call(h.env, "/api/dealer/cars", { body, cookie });
  expect(res.status).toBe(201);
  return ((await res.json()) as { car: { id: string } }).car;
}

describe("dealer cars", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("creates a car and lists it for the dealer who made it", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie, { title: "Kia Sportage", price: 850000, year: 2021, mileage: 42000 });

    const list = await call(h.env, "/api/dealer/cars", { cookie: a.cookie });
    expect(list.status).toBe(200);
    const body = (await list.json()) as { cars: Array<{ id: string; title: string; price: number; status: string }> };
    expect(body.cars).toHaveLength(1);
    expect(body.cars[0].id).toBe(car.id);
    expect(body.cars[0].price).toBe(850000);
    expect(body.cars[0].status).toBe("draft");
  });

  it("refuses a car with no title or a price that is not a whole number", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const noTitle = await call(h.env, "/api/dealer/cars", { body: { price: 1000 }, cookie: a.cookie });
    expect(noTitle.status).toBe(400);
    const badPrice = await call(h.env, "/api/dealer/cars", {
      body: { title: "Nissan Sunny", price: 1500.5 },
      cookie: a.cookie,
    });
    expect(badPrice.status).toBe(400);
    const badStatus = await call(h.env, "/api/dealer/cars", {
      body: { title: "Nissan Sunny", status: "sold" },
      cookie: a.cookie,
    });
    expect(badStatus.status).toBe(400);
  });

  it("requires a session for every car route", async () => {
    expect((await call(h.env, "/api/dealer/cars", { body: { title: "x y" } })).status).toBe(401);
    expect((await call(h.env, "/api/dealer/cars/car_1", { method: "GET" })).status).toBe(401);
    expect((await call(h.env, "/api/dealer/cars/car_1", { method: "DELETE" })).status).toBe(401);
  });

  it("shows one car with its photos", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    const res = await call(h.env, `/api/dealer/cars/${car.id}`, { cookie: a.cookie });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { car: { title: string }; photos: unknown[] };
    expect(body.car.title).toBe("Toyota Corolla 2020");
    expect(body.photos).toEqual([]);
  });

  it("keeps one dealer's car out of another dealer's hands", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const b = await dealer(h, "b@example.com", "Pearcy Motors");
    const car = await newCar(h, a.cookie, { title: "Secret Car" });

    const read = await call(h.env, `/api/dealer/cars/${car.id}`, { cookie: b.cookie });
    expect(read.status).toBe(404);
    const patch = await call(h.env, `/api/dealer/cars/${car.id}`, {
      method: "PATCH",
      body: { title: "Stolen" },
      cookie: b.cookie,
    });
    expect(patch.status).toBe(404);
    const del = await call(h.env, `/api/dealer/cars/${car.id}`, { method: "DELETE", cookie: b.cookie });
    expect(del.status).toBe(404);

    const bList = (await (await call(h.env, "/api/dealer/cars", { cookie: b.cookie })).json()) as { cars: unknown[] };
    expect(bList.cars).toEqual([]);

    const still = await call(h.env, `/api/dealer/cars/${car.id}`, { cookie: a.cookie });
    expect(still.status).toBe(200);
    expect(((await still.json()) as { car: { title: string } }).car.title).toBe("Secret Car");
  });

  it("patches only the fields it was given", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie, { title: "Honda Civic", price: 700000, make: "Honda", mileage: 90000 });

    const res = await call(h.env, `/api/dealer/cars/${car.id}`, {
      method: "PATCH",
      body: { price: 650000, status: "published" },
      cookie: a.cookie,
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      car: { price: number; status: string; title: string; make: string; mileage: number };
    };
    expect(body.car.price).toBe(650000);
    expect(body.car.status).toBe("published");
    expect(body.car.title).toBe("Honda Civic");
    expect(body.car.make).toBe("Honda");
    expect(body.car.mileage).toBe(90000);
  });

  it("deletes a car and drops it from the list", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    expect((await call(h.env, `/api/dealer/cars/${car.id}`, { method: "DELETE", cookie: a.cookie })).status).toBe(200);
    expect((await call(h.env, `/api/dealer/cars/${car.id}`, { cookie: a.cookie })).status).toBe(404);
    const list = (await (await call(h.env, "/api/dealer/cars", { cookie: a.cookie })).json()) as { cars: unknown[] };
    expect(list.cars).toEqual([]);
  });

  it("uploads a photo and serves it publicly", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    const res = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: a.cookie,
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { photo: { id: string; byte_size: number }; url: string };
    expect(body.photo.byte_size).toBe(PHOTO.byteLength);
    expect(body.url).toBe(`/media/${body.photo.id}`);

    const media = await call(h.env, body.url);
    expect(media.status).toBe(200);
    expect(media.headers.get("content-type")).toBe("image/jpeg");
    expect(media.headers.get("cache-control")).toContain("max-age=31536000");
    expect(new Uint8Array(await media.arrayBuffer())).toEqual(PHOTO);
  });

  it("refuses a photo that is not an image, or is empty", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    const wrongType = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "text/html" },
      cookie: a.cookie,
    });
    expect(wrongType.status).toBe(415);
    const empty = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: new Uint8Array(), contentType: "image/png" },
      cookie: a.cookie,
    });
    expect(empty.status).toBe(400);
  });

  it("caps a car at six photos", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    for (let i = 0; i < 6; i++) {
      const res = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
        raw: { body: PHOTO, contentType: "image/jpeg" },
        cookie: a.cookie,
      });
      expect(res.status).toBe(201);
    }
    const seventh = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: a.cookie,
    });
    expect(seventh.status).toBe(409);
  });

  it("does not let another dealer add or remove photos on a car", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const b = await dealer(h, "b@example.com", "Pearcy Motors");
    const car = await newCar(h, a.cookie);
    const upload = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: b.cookie,
    });
    expect(upload.status).toBe(404);

    const mine = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: a.cookie,
    });
    const photo = ((await mine.json()) as { photo: { id: string } }).photo;
    const steal = await call(h.env, `/api/dealer/cars/${car.id}/photos/${photo.id}`, {
      method: "DELETE",
      cookie: b.cookie,
    });
    expect(steal.status).toBe(404);
    expect((await call(h.env, `/media/${photo.id}`)).status).toBe(200);
  });

  it("removes a photo on request", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    const up = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/png" },
      cookie: a.cookie,
    });
    const photo = ((await up.json()) as { photo: { id: string } }).photo;
    const del = await call(h.env, `/api/dealer/cars/${car.id}/photos/${photo.id}`, {
      method: "DELETE",
      cookie: a.cookie,
    });
    expect(del.status).toBe(200);
    expect((await call(h.env, `/media/${photo.id}`)).status).toBe(404);
  });

  it("drops a car's photos when the car is deleted", async () => {
    const a = await dealer(h, "a@example.com", "Caspian Auto");
    const car = await newCar(h, a.cookie);
    const up = await call(h.env, `/api/dealer/cars/${car.id}/photos`, {
      raw: { body: PHOTO, contentType: "image/jpeg" },
      cookie: a.cookie,
    });
    const photo = ((await up.json()) as { photo: { id: string } }).photo;
    await call(h.env, `/api/dealer/cars/${car.id}`, { method: "DELETE", cookie: a.cookie });
    expect((await call(h.env, `/media/${photo.id}`)).status).toBe(404);
  });
});

describe("photo bytes", () => {
  it("normalises every shape D1 can return for a blob", async () => {
    const { toBytes } = await import("../src/db");
    expect(Array.from(toBytes(new Uint8Array([1, 2, 3])))).toEqual([1, 2, 3]);
    expect(Array.from(toBytes([4, 5]))).toEqual([4, 5]);
    expect(Array.from(toBytes(new Uint8Array([6, 7]).buffer))).toEqual([6, 7]);
    expect(toBytes(null).byteLength).toBe(0);
  });
});
