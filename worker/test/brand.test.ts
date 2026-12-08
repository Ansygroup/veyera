import { beforeEach, describe, expect, it } from "vitest";
import worker from "../src/index";
import { call, cookieOf, setup, type Env, type Harness } from "./harness";

const LOGO = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);

async function postForm(env: Env, path: string, fields: Record<string, string>, cookie?: string) {
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cookie) headers.cookie = cookie;
  return worker.fetch(
    new Request(`https://veyera.test${path}`, { method: "POST", headers, body: new URLSearchParams(fields).toString() }),
    env as never,
  );
}

async function postLogo(env: Env, cookie: string, bytes = LOGO, type = "image/png") {
  const data = new FormData();
  data.set("logo", new File([bytes], "logo.png", { type }));
  return worker.fetch(new Request("https://veyera.test/brand/logo", { method: "POST", headers: { cookie }, body: data }), env as never);
}

async function newDealer(env: Env, email: string, name: string) {
  const res = await postForm(env, "/signup", { email, name, password: "correct horse battery", code: "test-code" });
  return cookieOf(res);
}

const message = (res: Response) => decodeURIComponent(res.headers.get("location") ?? "");

describe("dealer identity", () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it("needs a session and shows the form to a dealer", async () => {
    const anon = await call(h.env, "/brand");
    expect(anon.status).toBe(303);
    expect(anon.headers.get("location")).toBe("/login");

    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const res = await call(h.env, "/brand", { cookie });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('name="brand_color"');
    expect(html).toContain('name="logo"');
    expect(html).toContain('action="/brand/logo"');
  });

  it("saves the identity and puts it on every page of the dealer site", async () => {
    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const saved = await postForm(
      h.env,
      "/brand",
      {
        brand_color: "#2f81f7",
        whatsapp: "+201000000000",
        address: "٦ شارع النيل، الجيزة",
        map_url: "https://maps.google.com/?q=giza",
        hours: "السبت للخميس، 10 لـ8",
        about: "معرض عربيات مستعملة ومضمونة.",
      },
      cookie,
    );
    expect(saved.status).toBe(303);
    expect(message(saved)).toContain("اتحفظت");

    for (const path of ["", "/cars", "/about", "/contact"]) {
      const page = await (await call(h.env, `/d/caspian-motors${path}`)).text();
      expect(page).toContain("#2f81f7");
      expect(page).toContain("Caspian Motors");
      expect(page).toContain("الجيزة");
    }
    const contact = await (await call(h.env, "/d/caspian-motors/contact")).text();
    expect(contact).toContain("wa.me/201000000000");
    expect(contact).toContain("maps.google.com");
    const about = await (await call(h.env, "/d/caspian-motors/about")).text();
    expect(about).toContain("معرض عربيات مستعملة ومضمونة");
  });

  it("refuses a colour that is not a hex code and a map link that is not a link", async () => {
    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const badColour = await postForm(h.env, "/brand", { brand_color: "red" }, cookie);
    expect(message(badColour)).toContain("هيكس");
    const badMap = await postForm(h.env, "/brand", { map_url: "javascript:alert(1)" }, cookie);
    expect(message(badMap)).toContain("http");
    const badPhone = await postForm(h.env, "/brand", { whatsapp: "abc" }, cookie);
    expect(message(badPhone)).toContain("واتساب");
    const page = await (await call(h.env, "/d/caspian-motors")).text();
    expect(page).not.toContain("javascript:alert");
  });

  it("stores the logo and serves it as the favicon and the header mark", async () => {
    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const up = await postLogo(h.env, cookie);
    expect(up.status).toBe(303);

    const logo = await call(h.env, "/d/caspian-motors/logo");
    expect(logo.status).toBe(200);
    expect(logo.headers.get("content-type")).toContain("image/png");
    expect(new Uint8Array(await logo.arrayBuffer())).toEqual(LOGO);

    const html = await (await call(h.env, "/d/caspian-motors")).text();
    expect(html).toContain('<link rel="icon" href="/d/caspian-motors/logo">');
    expect(html).toContain('src="/d/caspian-motors/logo"');
  });

  it("refuses a logo that is not an image", async () => {
    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const res = await postLogo(h.env, cookie, LOGO, "text/html");
    expect(res.status).toBe(303);
    expect(message(res)).toContain("صورة");
    expect((await call(h.env, "/d/caspian-motors/logo")).status).toBe(404);
  });

  it("gives two dealers two different brands with no trace of the platform", async () => {
    const a = await newDealer(h.env, "a@example.com", "Caspian Motors");
    const b = await newDealer(h.env, "b@example.com", "Pearcy Motors");
    await postForm(h.env, "/brand", { brand_color: "#ff0055", address: "الجيزة" }, a);
    await postForm(h.env, "/brand", { brand_color: "#00aa88", address: "الإسكندرية" }, b);

    const pageA = await (await call(h.env, "/d/caspian-motors")).text();
    const pageB = await (await call(h.env, "/d/pearcy-motors")).text();
    expect(pageA).toContain("#ff0055");
    expect(pageA).not.toContain("#00aa88");
    expect(pageB).toContain("#00aa88");
    expect(pageA).not.toContain("Pearcy Motors");
    expect(pageB).not.toContain("Caspian Motors");
    for (const path of ["", "/cars", "/about", "/contact"]) {
      for (const slug of ["caspian-motors", "pearcy-motors"]) {
        const page = await (await call(h.env, `/d/${slug}${path}`)).text();
        expect(page.toLowerCase()).not.toContain("veyera");
      }
    }
  });

  it("puts a real map on the contact page once the address is geocoded, and caches the point", async () => {
    let asked = 0;
    const fake: typeof fetch = async () => {
      asked += 1;
      return new Response(JSON.stringify([{ lat: "30.0131", lon: "31.2089" }]), { status: 200 });
    };
    const env = { ...h.env, GEOCODE_FETCH: fake };
    const cookie = await newDealer(env, "a@example.com", "Caspian Motors");
    await postForm(env, "/brand", { address: "الجيزة، مصر" }, cookie);
    expect(asked).toBe(1);
    const contact = await (await call(env, "/d/caspian-motors/contact")).text();
    expect(contact).toContain("openstreetmap.org/export/embed.html");
    expect(contact).toContain("marker=30.01310%2C31.20890");

    await postForm(env, "/brand", { address: "الجيزة، مصر", hours: "10 لـ8" }, cookie);
    expect(asked).toBe(1);
    const again = await (await call(env, "/d/caspian-motors/contact")).text();
    expect(again).toContain("openstreetmap.org/export/embed.html");
  });

  it("falls back to the address card when the address cannot be found", async () => {
    const cookie = await newDealer(h.env, "a@example.com", "Caspian Motors");
    await postForm(h.env, "/brand", { address: "مكان مش موجود خالص" }, cookie);
    const contact = await (await call(h.env, "/d/caspian-motors/contact")).text();
    expect(contact).not.toContain("openstreetmap.org/export/embed.html");
    expect(contact).toContain("موقع المعرض");
    expect(contact).toContain("افتح الموقع على الخريطة");
  });

  it("shows an empty page honestly when nothing is filled in", async () => {
    await newDealer(h.env, "a@example.com", "Caspian Motors");
    const about = await (await call(h.env, "/d/caspian-motors/about")).text();
    expect(about).toContain("المعرض لسه مضافش نبذة عنه");
    const contact = await (await call(h.env, "/d/caspian-motors/contact")).text();
    expect(contact).not.toContain("wa.me/");
    expect(contact).not.toContain("<iframe");
  });
});
