import { beforeEach, describe, expect, it } from "vitest";
import { call, setup, signup, type Harness } from "./harness";

const BRAND = {
  brand_color: "#2f81f7",
  address: "الجيزة، مصر",
  hours: "السبت للخميس",
  whatsapp: "+201000000000",
  about: "معرض عربيات",
};

function geocoder(answer: unknown, counter?: { n: number }): typeof fetch {
  return (async () => {
    if (counter) counter.n += 1;
    return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
}

describe("the dealer's brand over the API", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("saves the brand fields and puts them on the public showroom", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    expect((await call(h.env, "/api/dealer/brand", { body: BRAND, cookie })).status).toBe(200);
    const body = (await (await call(h.env, "/api/public/dealer/caspian-motors")).json()) as { dealer: Record<string, unknown> };
    expect(body.dealer).toMatchObject({
      brand_color: "#2f81f7",
      address: "الجيزة، مصر",
      hours: "السبت للخميس",
      whatsapp: "+201000000000",
      about: "معرض عربيات",
    });
  });

  it("geocodes the address once and caches the point", async () => {
    const counter = { n: 0 };
    const env = { ...h.env, GEOCODE_FETCH: geocoder([{ lat: "30.0131", lon: "31.2089" }], counter) };
    const { cookie } = await signup(env, "a@example.com", "Caspian Motors");
    await call(env, "/api/dealer/brand", { body: BRAND, cookie });
    expect(counter.n).toBe(1);
    await call(env, "/api/dealer/brand", { body: { ...BRAND, hours: "٩ لـ٩" }, cookie });
    expect(counter.n).toBe(1);
    const body = (await (await call(env, "/api/public/dealer/caspian-motors")).json()) as { dealer: { lat: number; lon: number } };
    expect(body.dealer.lat).toBeCloseTo(30.0131, 3);
    expect(body.dealer.lon).toBeCloseTo(31.2089, 3);
  });

  it("leaves the point empty when the address cannot be found", async () => {
    const env = { ...h.env, GEOCODE_FETCH: geocoder([]) };
    const { cookie } = await signup(env, "a@example.com", "Caspian Motors");
    await call(env, "/api/dealer/brand", { body: BRAND, cookie });
    const body = (await (await call(env, "/api/public/dealer/caspian-motors")).json()) as { dealer: { lat: number | null; address: string } };
    expect(body.dealer.lat).toBeNull();
    expect(body.dealer.address).toBe("الجيزة، مصر");
  });

  it("refuses a colour that is not a hex code", async () => {
    const { cookie } = await signup(h.env, "a@example.com", "Caspian Motors");
    expect((await call(h.env, "/api/dealer/brand", { body: { ...BRAND, brand_color: "blue" }, cookie })).status).toBe(400);
  });
});
