import { describe, expect, it } from "vitest";
import {
  balanceSeries,
  monthlyPayment,
  payoffDate,
  totalInterest,
} from "../finance";

describe("monthlyPayment", () => {
  it("matches the showroom quote for the Corva V3", () => {
    // $42,300 on the road, $4,250 down, 60 months at 4.9%
    const pay = monthlyPayment(42300 - 4250, 4.9, 60);
    expect(pay).toBeGreaterThan(714);
    expect(pay).toBeLessThan(718);
  });

  it("behaves like simple division at zero APR", () => {
    expect(monthlyPayment(1200, 0, 12)).toBeCloseTo(100, 5);
  });

  it("returns zero when there is nothing to finance", () => {
    expect(monthlyPayment(0, 4.9, 60)).toBe(0);
    expect(monthlyPayment(-500, 4.9, 60)).toBe(0);
  });
});

describe("totalInterest", () => {
  it("is zero at zero APR and positive otherwise", () => {
    expect(totalInterest(1000, 0, 10)).toBeCloseTo(0, 5);
    expect(totalInterest(40000, 5, 60)).toBeGreaterThan(4000);
  });
});

describe("balanceSeries", () => {
  it("starts at the principal and reaches zero at the end", () => {
    const series = balanceSeries(38050, 4.9, 60);
    expect(series[0].balance).toBe(38050);
    expect(series[series.length - 1].balance).toBe(0);
    expect(series.length).toBeGreaterThan(3);
  });
});

describe("payoffDate", () => {
  it("returns a readable month and year", () => {
    const label = payoffDate(24, new Date(2026, 0, 15));
    expect(label).toMatch(/2028/);
    expect(label).toMatch(/month|January|February|March|April|May|June|July|August|September|October|November|December/i);
  });
});
