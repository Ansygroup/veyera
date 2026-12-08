import { describe, expect, it } from "vitest";
import { draft } from "../writer";
import { CARS } from "../../data/cars";
import { money } from "../format";

const car = CARS[1];
const base = { car, compareSlugs: ["lumen-e7", "sarek-terra-x5", "vantis-rs"], name: "Alex Moreno" };

describe("writing studio", () => {
  it("writes a listing from the real car data", () => {
    const text = draft({ ...base, kind: "listing", tone: "warm" });
    expect(text).toContain(car.model);
    expect(text).toContain(car.highlights[0]);
    expect(text).toContain(money(car.price + 1000));
    expect(text).toContain(car.stock);
  });

  it("writes a dealer email with a subject and questions", () => {
    const text = draft({ ...base, kind: "dealer", tone: "formal" });
    expect(text).toContain("Subject:");
    expect(text).toContain(car.dealer.name);
    expect(text).toContain("out-the-door");
    expect(text).toContain("Kind regards");
  });

  it("negotiates below the asking price", () => {
    const text = draft({ ...base, kind: "offer", tone: "warm" });
    const offer = Number(text.match(/\$([\d,]+)/)?.[1].replace(/,/g, ""));
    expect(offer).toBeGreaterThan(0);
    expect(offer).toBeLessThan(car.price);
  });

  it("adds social hashtags", () => {
    const text = draft({ ...base, kind: "caption", tone: "concise" });
    expect(text).toContain("#Veyera");
    expect(text).toContain(`#${car.body}`);
  });

  it("summarises three cars for comparison", () => {
    const text = draft({ ...base, kind: "compare", tone: "warm" });
    expect(text).toContain("Comparing 3 cars");
    expect(text).toContain("Sarek Terra X5");
    expect(text).toContain("leads at");
  });
});
