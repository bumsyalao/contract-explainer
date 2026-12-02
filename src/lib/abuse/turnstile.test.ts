import { describe, expect, it } from "vitest";
import { turnstileConfigured, turnstileSiteKey, verifyTurnstile } from "./turnstile";

const reply = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

describe("turnstile settings", () => {
  it("is off without a secret and on with one", () => {
    expect(turnstileConfigured({})).toBe(false);
    expect(turnstileConfigured({ TURNSTILE_SECRET_KEY: "  " })).toBe(false);
    expect(turnstileConfigured({ TURNSTILE_SECRET_KEY: "s" })).toBe(true);
  });
  it("reads the public site key", () => {
    expect(turnstileSiteKey({})).toBeNull();
    expect(turnstileSiteKey({ TURNSTILE_SITE_KEY: " abc " })).toBe("abc");
  });
});

describe("verifyTurnstile", () => {
  const env = { TURNSTILE_SECRET_KEY: "secret" };

  it("skips the check when no secret is set", async () => {
    expect(await verifyTurnstile(null, "1.2.3.4", {}, reply({ success: false }))).toBe("skipped");
  });

  it("fails a missing, empty or oversized token without calling Cloudflare", async () => {
    let called = false;
    const spy = (async () => ((called = true), { ok: true, json: async () => ({ success: true }) })) as unknown as typeof fetch;
    expect(await verifyTurnstile(null, "1.2.3.4", env, spy)).toBe("failed");
    expect(await verifyTurnstile("", "1.2.3.4", env, spy)).toBe("failed");
    expect(await verifyTurnstile("x".repeat(5000), "1.2.3.4", env, spy)).toBe("failed");
    expect(called).toBe(false);
  });

  it("passes when Cloudflare says success, and fails when it says anything else", async () => {
    expect(await verifyTurnstile("tok", "1.2.3.4", env, reply({ success: true }))).toBe("ok");
    expect(await verifyTurnstile("tok", "1.2.3.4", env, reply({ success: false, "error-codes": ["invalid-input-response"] }))).toBe("failed");
    expect(await verifyTurnstile("tok", "1.2.3.4", env, reply({}))).toBe("failed");
  });

  it("fails closed when Cloudflare cannot be reached or answers with an error", async () => {
    const down = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
    expect(await verifyTurnstile("tok", "1.2.3.4", env, down)).toBe("failed");
    expect(await verifyTurnstile("tok", "1.2.3.4", env, reply({ success: true }, false))).toBe("failed");
  });

  it("sends the secret, the token and the address, and omits an unknown address", async () => {
    const seen: URLSearchParams[] = [];
    const spy = (async (_u: string, init: RequestInit) => (seen.push(init.body as URLSearchParams), { ok: true, json: async () => ({ success: true }) })) as unknown as typeof fetch;
    await verifyTurnstile("tok", "203.0.113.5", env, spy);
    await verifyTurnstile("tok", "unknown", env, spy);
    expect(Object.fromEntries(seen[0])).toEqual({ secret: "secret", response: "tok", remoteip: "203.0.113.5" });
    expect(Object.fromEntries(seen[1])).toEqual({ secret: "secret", response: "tok" });
  });
});
