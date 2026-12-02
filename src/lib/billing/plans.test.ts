import { describe, expect, it } from "vitest";
import { analysesLabel, formatUsd, getPlan, isPlanId, PLANS, PURCHASABLE_PLAN_IDS, priceLabel } from "./plans";

describe("plans", () => {
  it("lists the five plans in order, with unique ids", () => {
    expect(PLANS.map((p) => p.id)).toEqual(["free", "single", "pack5", "pro", "business"]);
    expect(new Set(PLANS.map((p) => p.id)).size).toBe(5);
  });

  it("has the starting prices in US dollars", () => {
    expect(getPlan("free")?.priceCents).toBe(0);
    expect(getPlan("single")?.priceCents).toBe(600);
    expect(getPlan("pack5")?.priceCents).toBe(1900);
    expect(getPlan("pro")?.priceCents).toBe(1200);
    expect(getPlan("business")?.priceCents).toBeNull();
  });

  it("has the starting allowances", () => {
    expect(getPlan("free")?.analyses).toEqual({ count: 1, per: "once" });
    expect(getPlan("single")?.analyses).toEqual({ count: 1, per: "once" });
    expect(getPlan("pack5")?.analyses).toEqual({ count: 5, per: "once" });
    expect(getPlan("pro")?.analyses).toEqual({ count: 15, per: "month" });
    expect(getPlan("business")?.analyses).toBeNull();
  });

  it("prices are whole cents, and only paid plans have an interval", () => {
    for (const p of PLANS) {
      if (p.priceCents !== null) expect(Number.isInteger(p.priceCents), p.id).toBe(true);
      if (!p.priceCents) expect(p.interval, p.id).toBeNull();
      else expect(p.interval, p.id).not.toBeNull();
    }
    expect(getPlan("pro")?.interval).toBe("month");
  });

  it("only Single, 5-pack and Pro can be bought, and each has a checkout link", () => {
    expect(PURCHASABLE_PLAN_IDS).toEqual(["single", "pack5", "pro"]);
    for (const p of PLANS) expect(p.cta.href === `/checkout/${p.id}`, p.id).toBe(p.purchasable);
  });

  it("labels prices and allowances the way people read them", () => {
    expect(formatUsd(600)).toBe("$6");
    expect(formatUsd(1999)).toBe("$19.99");
    expect(PLANS.map(priceLabel)).toEqual(["Free", "$6", "$19", "$12 a month", "Contact us"]);
    expect(PLANS.map(analysesLabel)).toEqual(["1 analysis", "1 analysis", "5 analyses", "15 analyses a month", "Agreed with you"]);
  });

  it("knows which ids are plans", () => {
    expect(isPlanId("pro")).toBe(true);
    expect(isPlanId("gold")).toBe(false);
    expect(isPlanId(7)).toBe(false);
  });

  it("makes no claim of guarantees or refunds in its text", () => {
    const text = JSON.stringify(PLANS);
    expect(text).not.toMatch(/guarantee|refund|unlimited/i);
  });
});
