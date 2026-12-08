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
  description: "",
  status: "available",
};

const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

async function showroom(h: Harness) {
  const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
  const created = await call(h.env, "/api/dealer/cars", { body: CAR, cookie });
  const car = ((await created.json()) as { car: { id: string } }).car;
  const form = new FormData();
  form.append("images", new File([PHOTO], "car.jpg", { type: "image/jpeg" }));
  await call(h.env, `/api/dealer/cars/${car.id}/images`, { method: "POST", form, cookie });
  return { cookie, car };
}

describe("what a buyer's link gets", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("serves the showroom with its cars and photos", async () => {
    const { car } = await showroom(h);
    const res = await call(h.env, "/api/public/dealer/caspian-motors");
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      dealer: { name: string; slug: string; currency: string; logo_url: string | null };
      cars: { id: string; images: { url: string }[] }[];
    };
    expect(body.dealer).toMatchObject({ name: "Caspian Motors", slug: "caspian-motors", currency: "EGP" });
    expect(body.dealer.logo_url).toBeNull();
    expect(body.cars).toHaveLength(1);
    expect(body.cars[0].id).toBe(car.id);
    expect(body.cars[0].images).toHaveLength(1);
  });

  it("leaves an unfilled brand field empty instead of inventing one", async () => {
    await showroom(h);
    const body = (await (await call(h.env, "/api/public/dealer/caspian-motors")).json()) as { dealer: Record<string, unknown> };
    for (const key of ["address", "hours", "about", "map_url", "brand_color"]) {
      expect(body.dealer[key]).toBeNull();
    }
    expect(body.dealer.lat).toBeNull();
  });

  it("opens one car by id and refuses an unknown one", async () => {
    const { car } = await showroom(h);
    const res = await call(h.env, `/api/public/cars/${car.id}`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { car: { make: string }; dealer: { slug: string } };
    expect(body.car.make).toBe("Kia");
    expect(body.dealer.slug).toBe("caspian-motors");
    expect((await call(h.env, "/api/public/cars/car-nope")).status).toBe(404);
  });

  it("takes a buyer's enquiry and shows it to the dealer as new", async () => {
    const { car, cookie } = await showroom(h);
    const res = await call(h.env, "/api/public/leads", {
      body: { car_id: car.id, name: "منى", phone: "01000000000", message: "لسه متاحة؟" },
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { ok: boolean; lead_id: string; dealer: { name: string } };
    expect(body.ok).toBe(true);
    expect(body.dealer.name).toBe("Caspian Motors");
    const leads = (await (await call(h.env, "/api/dealer/leads", { cookie })).json()) as {
      leads: { customer_name: string; phone: string; status: string; make: string; year: number }[];
    };
    expect(leads.leads).toHaveLength(1);
    expect(leads.leads[0]).toMatchObject({ customer_name: "منى", phone: "01000000000", status: "new", make: "Kia", year: 2022 });
  });

  it("refuses an enquiry with no usable phone number", async () => {
    const { car } = await showroom(h);
    expect((await call(h.env, "/api/public/leads", { body: { car_id: car.id, name: "x", phone: "12" } })).status).toBe(400);
  });

  it("serves the dealer's logo once one is uploaded", async () => {
    const { cookie } = await showroom(h);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const form = new FormData();
    form.append("logo", new File([png], "logo.png", { type: "image/png" }));
    const up = await call(h.env, "/api/dealer/logo", { method: "POST", form, cookie });
    expect(up.status).toBe(200);
    const body = (await up.json()) as { dealer: { logo_url: string } };
    expect(body.dealer.logo_url).toBe("/api/public/dealer/caspian-motors/logo");
    const logo = await call(h.env, body.dealer.logo_url);
    expect(logo.status).toBe(200);
    expect(logo.headers.get("content-type")).toBe("image/png");
    const pub = (await (await call(h.env, "/api/public/dealer/caspian-motors")).json()) as { dealer: { logo_url: string } };
    expect(pub.dealer.logo_url).toBe("/api/public/dealer/caspian-motors/logo");
  });
});
