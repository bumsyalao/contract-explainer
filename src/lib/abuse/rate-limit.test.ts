import { afterEach, describe, expect, it } from "vitest";
import { BindingRateLimiter, DEFAULT_PER_MINUTE, getRateLimiter, MemoryRateLimiter, perMinute, resetMemoryLimiters } from "./rate-limit";

afterEach(() => {
  resetMemoryLimiters();
  delete (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")];
});

describe("MemoryRateLimiter", () => {
  it("allows up to the limit, then says how long to wait", async () => {
    let t = 1_000_000;
    const l = new MemoryRateLimiter(3, 60_000, () => t);
    for (let i = 0; i < 3; i++) expect((await l.check("a")).allowed).toBe(true);
    const blocked = await l.check("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
    t += 20_000;
    expect((await l.check("a")).retryAfterSeconds).toBe(40);
  });

  it("frees a slot once the oldest call is a full window old", async () => {
    let t = 0;
    const l = new MemoryRateLimiter(2, 60_000, () => t);
    await l.check("a");
    t += 30_000;
    await l.check("a");
    expect((await l.check("a")).allowed).toBe(false);
    t += 30_000;
    expect((await l.check("a")).allowed).toBe(true);
  });

  it("counts each address on its own", async () => {
    const l = new MemoryRateLimiter(1, 60_000, () => 0);
    expect((await l.check("a")).allowed).toBe(true);
    expect((await l.check("b")).allowed).toBe(true);
    expect((await l.check("a")).allowed).toBe(false);
  });

  it("forgets quiet addresses so memory cannot grow without end", async () => {
    let t = 0;
    const l = new MemoryRateLimiter(5, 60_000, () => t);
    for (let i = 0; i < 100; i++) await l.check(`ip${i}`);
    t += 130_000;
    await l.check("fresh");
    expect((l as unknown as { hits: Map<string, number[]> }).hits.size).toBe(1);
  });
});

describe("BindingRateLimiter", () => {
  it("allows when the binding says success, and blocks with the period when it does not", async () => {
    const ok = new BindingRateLimiter({ limit: async () => ({ success: true }) }, 60);
    const no = new BindingRateLimiter({ limit: async () => ({ success: false }) }, 60);
    expect(await ok.check("a")).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(await no.check("a")).toEqual({ allowed: false, retryAfterSeconds: 60 });
  });

  it("passes the address as the key", async () => {
    const keys: string[] = [];
    await new BindingRateLimiter({ limit: async ({ key }) => (keys.push(key), { success: true }) }, 60).check("203.0.113.5");
    expect(keys).toEqual(["203.0.113.5"]);
  });
});

describe("perMinute and getRateLimiter", () => {
  it("has defaults, and reads overrides from the environment", () => {
    expect(perMinute("analyze", {})).toBe(DEFAULT_PER_MINUTE.analyze);
    expect(perMinute("ask", { RATE_LIMIT_ASK_PER_MIN: "40" })).toBe(40);
    expect(perMinute("ask", { RATE_LIMIT_ASK_PER_MIN: "0" })).toBe(DEFAULT_PER_MINUTE.ask);
    expect(perMinute("ask", { RATE_LIMIT_ASK_PER_MIN: "lots" })).toBe(DEFAULT_PER_MINUTE.ask);
    expect(perMinute("ask", { RATE_LIMIT_ASK_PER_MIN: "99999999" })).toBe(10_000);
  });

  it("uses the memory limiter off Cloudflare, and the same counter on every call", async () => {
    const env = { RATE_LIMIT_ANALYZE_PER_MIN: "1" };
    expect((await getRateLimiter("analyze", env).check("a")).allowed).toBe(true);
    expect((await getRateLimiter("analyze", env).check("a")).allowed).toBe(false);
  });

  it("uses the Cloudflare binding when the Worker provides one", async () => {
    const calls: string[] = [];
    (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = {
      env: { ANALYZE_LIMITER: { limit: async ({ key }: { key: string }) => (calls.push(key), { success: false }) } },
    };
    const d = await getRateLimiter("analyze", {}).check("203.0.113.5");
    expect(calls).toEqual(["203.0.113.5"]);
    expect(d.allowed).toBe(false);
    // a route without a binding still falls back to memory
    expect((await getRateLimiter("ask", {}).check("a")).allowed).toBe(true);
  });
});
