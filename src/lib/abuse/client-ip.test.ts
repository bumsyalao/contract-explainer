import { describe, expect, it } from "vitest";
import { getClientIp } from "./client-ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("getClientIp", () => {
  it("prefers the Cloudflare header, which a visitor cannot forge", () => {
    expect(getClientIp(h({ "cf-connecting-ip": "203.0.113.5", "x-forwarded-for": "198.51.100.9", "x-real-ip": "198.51.100.8" }))).toBe("203.0.113.5");
  });
  it("then x-real-ip, then the first x-forwarded-for address", () => {
    expect(getClientIp(h({ "x-real-ip": "198.51.100.8", "x-forwarded-for": "1.1.1.1" }))).toBe("198.51.100.8");
    expect(getClientIp(h({ "x-forwarded-for": " 198.51.100.9 , 10.0.0.1" }))).toBe("198.51.100.9");
  });
  it("puts requests with no address in one shared bucket", () => {
    expect(getClientIp(h({}))).toBe("unknown");
    expect(getClientIp(h({ "cf-connecting-ip": "  " }))).toBe("unknown");
  });
});
