import { describe, expect, it } from "vitest";
import { handleCheckout, handleCredits, isSafeRedirect } from "./handlers";
import { MockProvider } from "./mock";
import { NotConfiguredProvider } from "./provider";
import type { BillingProvider } from "./types";

const post = (body: unknown) => new Request("http://x/api/checkout", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });

describe("handleCheckout", () => {
  it("says payments open soon when nothing is configured", async () => {
    const res = await handleCheckout(post({ planId: "single" }), () => new NotConfiguredProvider());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "not_configured", message: "Payments open soon." });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("returns where to go when a provider gives a checkout address", async () => {
    const res = await handleCheckout(post({ planId: "pro" }), () => new MockProvider());
    expect(await res.json()).toEqual({ status: "redirect", url: "/checkout/success" });
  });

  it("rejects bad bodies, unknown plans and plans that cannot be bought", async () => {
    const p = () => new NotConfiguredProvider();
    expect((await handleCheckout(post("not json"), p)).status).toBe(400);
    expect((await handleCheckout(post({}), p)).status).toBe(400);
    expect((await handleCheckout(post({ planId: "gold" }), p)).status).toBe(404);
    expect((await handleCheckout(post({ planId: "free" }), p)).status).toBe(400);
    expect((await handleCheckout(post({ planId: "business" }), p)).status).toBe(400);
    expect((await handleCheckout(post({ planId: "x".repeat(5000) }), p)).status).toBe(400);
  });

  it("never sends the browser an unsafe address", async () => {
    const evil: BillingProvider = { name: "evil", createCheckoutSession: async () => ({ status: "redirect", url: "javascript:alert(1)" }), getCreditBalance: async () => ({ status: "ok", credits: 0 }) };
    const res = await handleCheckout(post({ planId: "single" }), () => evil);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("javascript");
  });

  it("does not echo upstream error text", async () => {
    const broken: BillingProvider = { name: "broken", createCheckoutSession: async () => { throw new Error("secret key sk_live_123 rejected"); }, getCreditBalance: async () => ({ status: "ok", credits: 0 }) };
    const res = await handleCheckout(post({ planId: "single" }), () => broken);
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("sk_live");
  });
});

describe("isSafeRedirect", () => {
  it("allows paths on this site and https addresses only", () => {
    expect(isSafeRedirect("/checkout/success")).toBe(true);
    expect(isSafeRedirect("https://checkout.example.com/pay/abc")).toBe(true);
    for (const bad of ["http://example.com", "//evil.com", "javascript:alert(1)", "data:text/html,x", "", "ftp://x"]) expect(isSafeRedirect(bad), bad).toBe(false);
  });
});

describe("handleCredits", () => {
  it("reports not configured, or the balance", async () => {
    expect(await (await handleCredits(() => new NotConfiguredProvider())).json()).toEqual({ status: "not_configured", message: "Payments open soon." });
    expect(await (await handleCredits(() => new MockProvider(2))).json()).toEqual({ status: "ok", credits: 2 });
  });
});
