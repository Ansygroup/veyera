import { describe, expect, it } from "vitest";
import { answer, extractBudget } from "../agent";

const ctx = (over: Partial<Parameters<typeof answer>[1]> = {}) => ({
  saved: ["vantis-gt-r"],
  compare: ["lumen-e7", "sarek-terra-x5"],
  name: "Alex Moreno",
  orders: [],
  ...over,
});

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe("budget parsing", () => {
  it("understands k, dollars and bare thousands", () => {
    expect(extractBudget("electric under 45k")).toBe(45000);
    expect(extractBudget("show me cars under $30,000")).toBe(30000);
    expect(extractBudget("around 25")).toBe(25000);
    expect(extractBudget("no numbers here")).toBeNull();
  });
});

describe("search answers", () => {
  it("filters electric cars by budget and stays inside it", () => {
    const result = answer("show me electric cars under 45k", ctx());
    const slugs = result.cars.map((c) => c.slug);
    expect(slugs).toContain("nuvo-uno");
    expect(slugs).toContain("corva-v3");
    expect(slugs).not.toContain("lumen-e7");
    expect(result.cars.every((c) => c.fuel === "Electric" && c.price <= 45000)).toBe(true);
    expect(result.to).toBe("/buy?fuel=electric&max=45000");
  });

  it("answers single-result questions with the detail sentence", () => {
    const result = answer("seven seats", ctx());
    expect(result.cars.map((c) => c.slug)).toEqual(["sarek-terra-x5"]);
    expect(result.text).toContain("is the only one that fits");
  });

  it("falls back to guidance rather than random listings", () => {
    const result = answer("blah blah shoes", ctx());
    expect(result.cars).toHaveLength(0);
    expect(result.text).toContain("I can help with the inventory");
  });
});

describe("booking", () => {
  it("books a named car at a parsed time", () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const result = answer("book the lumen e7 tomorrow at 10:30", ctx());
    expect(result.booking).toEqual({
      slug: "lumen-e7",
      date: iso(tomorrow),
      slot: "10:30",
    });
    expect(result.to).toBe("/drives");
  });

  it("snaps unusual times to the nearest slot", () => {
    const result = answer("book a test drive tomorrow at 2pm for the vantis gt-r", ctx());
    expect(result.booking?.slot).toBe("14:00");
  });

  it("asks which car when none is named", () => {
    const result = answer("book a test drive", ctx());
    expect(result.booking).toBeUndefined();
    expect(result.cars.length).toBeGreaterThan(1);
  });
});

describe("orders", () => {
  it("reports the latest order status", () => {
    const result = answer(
      "where is my order",
      ctx({ orders: [{ id: "DR-482913", slug: "lumen-e7", status: "Paperwork", placed: "" }] }),
    );
    expect(result.text).toContain("DR-482913");
    expect(result.text).toContain("Paperwork");
    expect(result.to).toBe("/finance/orders");
  });

  it("explains there is no order yet", () => {
    const result = answer("where is my order", ctx());
    expect(result.text).toContain("don't have an order");
  });
});

describe("comparison", () => {
  it("uses the compare tray", () => {
    const result = answer("compare", ctx());
    expect(result.cars.map((c) => c.slug)).toEqual(["lumen-e7", "sarek-terra-x5"]);
    expect(result.text).toContain("Lumen E7 Sedan");
    expect(result.to).toBe("/saved/compare");
  });
});
