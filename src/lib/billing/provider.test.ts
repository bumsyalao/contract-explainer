import { describe, expect, it } from "vitest";
import { paymentsEnabled } from "./config";
import { getBillingProvider, InvalidPlanError, NotConfiguredProvider, PAYMENTS_SOON } from "./provider";

describe("paymentsEnabled", () => {
  it("is off by default and unless exactly 'on'", () => {
    expect(paymentsEnabled({})).toBe(false);
    for (const v of ["", "off", "true", "1", "yes", "ON "]) {
      expect(paymentsEnabled({ PAYMENTS_ENABLED: v }), v).toBe(v.trim().toLowerCase() === "on");
    }
    expect(paymentsEnabled({ PAYMENTS_ENABLED: "on" })).toBe(true);
  });
});

describe("getBillingProvider", () => {
  it("is the not-configured provider when payments are off", () => {
    const p = getBillingProvider({});
    expect(p).toBeInstanceOf(NotConfiguredProvider);
    expect(p.name).toBe("not-configured");
  });

  it("is still not configured when switched on, because no payment provider exists yet", async () => {
    const p = getBillingProvider({ PAYMENTS_ENABLED: "on" });
    expect(p.name).toBe("not-configured");
    const r = await p.createCheckoutSession("single");
    expect(r.status).toBe("not_configured");
  });

  it("never picks the mock in production, even if asked", () => {
    const p = getBillingProvider({ PAYMENTS_ENABLED: "on", BILLING_PROVIDER: "mock", NODE_ENV: "production" });
    expect(p.name).toBe("not-configured");
  });

  it("picks the mock outside production when asked, with the credits it is given", async () => {
    const p = getBillingProvider({ PAYMENTS_ENABLED: "on", BILLING_PROVIDER: "mock", NODE_ENV: "development", BILLING_MOCK_CREDITS: "3" });
    expect(p.name).toBe("mock");
    expect(await p.getCreditBalance()).toEqual({ status: "ok", credits: 3 });
    expect(await p.createCheckoutSession("pack5")).toEqual({ status: "redirect", url: "/checkout/success" });
  });

  it("ignores the mock setting when payments are off", () => {
    expect(getBillingProvider({ BILLING_PROVIDER: "mock", NODE_ENV: "development" }).name).toBe("not-configured");
  });

  it("clamps odd mock credit values to a whole number of at least zero", async () => {
    const env = { PAYMENTS_ENABLED: "on", BILLING_PROVIDER: "mock", NODE_ENV: "development" };
    expect(await getBillingProvider({ ...env, BILLING_MOCK_CREDITS: "-4" }).getCreditBalance()).toEqual({ status: "ok", credits: 0 });
    expect(await getBillingProvider({ ...env, BILLING_MOCK_CREDITS: "2.9" }).getCreditBalance()).toEqual({ status: "ok", credits: 2 });
    expect(await getBillingProvider({ ...env, BILLING_MOCK_CREDITS: "abc" }).getCreditBalance()).toEqual({ status: "ok", credits: 0 });
  });
});

describe("NotConfiguredProvider", () => {
  it("says payments open soon, for checkout and for the balance", async () => {
    const p = new NotConfiguredProvider();
    expect(await p.createCheckoutSession("pro")).toEqual({ status: "not_configured", message: PAYMENTS_SOON });
    expect(await p.getCreditBalance()).toEqual({ status: "not_configured", message: PAYMENTS_SOON });
  });

  it("refuses plans that cannot be bought online", async () => {
    const p = new NotConfiguredProvider();
    await expect(p.createCheckoutSession("free")).rejects.toBeInstanceOf(InvalidPlanError);
    await expect(p.createCheckoutSession("business")).rejects.toBeInstanceOf(InvalidPlanError);
  });
});
