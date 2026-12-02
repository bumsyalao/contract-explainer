import { describe, expect, it } from "vitest";
import { guardRequest } from "./guard";
import { MemoryRateLimiter } from "./rate-limit";

const req = (headers: Record<string, string> = {}) => new Request("http://x/api/analyze-text", { method: "POST", body: "secret contract text", headers });

describe("guardRequest", () => {
  it("lets a request through when everything is fine", async () => {
    expect(await guardRequest(req({ "cf-connecting-ip": "1.1.1.1" }), "analyze", {}, { limiter: new MemoryRateLimiter(1, 60_000, () => 0) })).toBeNull();
  });

  it("answers 503 when live analysis is off, before using up a rate-limit slot", async () => {
    const limiter = new MemoryRateLimiter(1, 60_000, () => 0);
    const res = await guardRequest(req(), "analyze", { requireLive: true }, { limiter, live: () => false });
    expect(res?.status).toBe(503);
    expect((await res!.json()).error.code).toBe("LIVE_DISABLED");
    expect((await limiter.check("unknown")).allowed).toBe(true);
  });

  it("answers 429 with Retry-After once the limit is used", async () => {
    const limiter = new MemoryRateLimiter(1, 60_000, () => 0);
    const headers = { "cf-connecting-ip": "1.1.1.1" };
    expect(await guardRequest(req(headers), "ask", {}, { limiter })).toBeNull();
    const res = await guardRequest(req(headers), "ask", {}, { limiter });
    expect(res?.status).toBe(429);
    expect(res?.headers.get("retry-after")).toBe("60");
    const body = await res!.json();
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(body.error.retryAfterSeconds).toBe(60);
  });

  it("limits each address separately", async () => {
    const limiter = new MemoryRateLimiter(1, 60_000, () => 0);
    expect(await guardRequest(req({ "cf-connecting-ip": "1.1.1.1" }), "ask", {}, { limiter })).toBeNull();
    expect(await guardRequest(req({ "cf-connecting-ip": "2.2.2.2" }), "ask", {}, { limiter })).toBeNull();
  });

  it("answers 403 when the human check fails, and passes the token and address to it", async () => {
    const seen: [string | null, string][] = [];
    const verify = async (t: string | null, ip: string) => (seen.push([t, ip]), "failed" as const);
    const res = await guardRequest(req({ "x-turnstile-token": "tok", "cf-connecting-ip": "1.1.1.1" }), "analyze", { turnstile: true }, { limiter: new MemoryRateLimiter(5), verify });
    expect(res?.status).toBe(403);
    expect((await res!.json()).error.code).toBe("HUMAN_CHECK_FAILED");
    expect(seen).toEqual([["tok", "1.1.1.1"]]);
  });

  it("goes on when the human check passes or is skipped, and does not run it for other routes", async () => {
    for (const result of ["ok", "skipped"] as const) {
      expect(await guardRequest(req(), "analyze", { turnstile: true }, { limiter: new MemoryRateLimiter(5), verify: async () => result })).toBeNull();
    }
    let ran = false;
    await guardRequest(req(), "ask", {}, { limiter: new MemoryRateLimiter(5), verify: async () => ((ran = true), "failed") });
    expect(ran).toBe(false);
  });

  it("never reads the request body", async () => {
    const r = req();
    await guardRequest(r, "analyze", {}, { limiter: new MemoryRateLimiter(5) });
    expect(r.bodyUsed).toBe(false);
  });
});
