import { beforeEach, describe, expect, it } from "vitest";
import { call, cookieOf, setup, type Harness } from "./harness";

const CODE = "test-code";

async function register(h: Harness, email: string, phone: string) {
  const res = await call(h.env, "/api/dealer/register", {
    body: { email, name: "Caspian Motors", password: "correct horse battery", code: CODE, city: "Cairo", phone },
  });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { dealer: { default_lang: string; slug: string } };
  return { dealer: body.dealer, cookie: cookieOf(res) };
}

describe("the language a showroom opens in", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("opens Arabic for an Egyptian number and English for any other", async () => {
    const eg = await register(h, "eg@example.com", "01001112233");
    expect(eg.dealer.default_lang).toBe("ar");
    const us = await register(h, "us@example.com", "+14155550123");
    expect(us.dealer.default_lang).toBe("en");
  });

  it("lets the dealer set it, and serves it with the public showroom", async () => {
    const { dealer, cookie } = await register(h, "us@example.com", "+14155550123");
    const saved = await call(h.env, "/api/dealer/brand", {
      body: { name: "Caspian Motors", city: "Cairo", default_lang: "ar" },
      cookie,
    });
    expect(saved.status).toBe(200);
    const pub = await call(h.env, `/api/public/dealer/${dealer.slug}`);
    expect(pub.status).toBe(200);
    const body = (await pub.json()) as { dealer: { default_lang: string } };
    expect(body.dealer.default_lang).toBe("ar");
  });

  it("refuses a language it does not have", async () => {
    const { cookie } = await register(h, "x@example.com", "01001112233");
    const res = await call(h.env, "/api/dealer/brand", {
      body: { name: "Caspian Motors", city: "Cairo", default_lang: "fr" },
      cookie,
    });
    expect(res.status).toBe(400);
  });
});
