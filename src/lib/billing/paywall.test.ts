import { describe, expect, it } from "vitest";
import { isOutOfCredits } from "./paywall";

describe("isOutOfCredits", () => {
  it("is false whenever payments are off", () => {
    expect(isOutOfCredits(false, { status: "ok", credits: 0 })).toBe(false);
    expect(isOutOfCredits(false, null)).toBe(false);
  });
  it("is false while the balance is unknown or not configured", () => {
    expect(isOutOfCredits(true, null)).toBe(false);
    expect(isOutOfCredits(true, { status: "not_configured", message: "Payments open soon." })).toBe(false);
  });
  it("is true only for a known balance of zero or less", () => {
    expect(isOutOfCredits(true, { status: "ok", credits: 0 })).toBe(true);
    expect(isOutOfCredits(true, { status: "ok", credits: -1 })).toBe(true);
    expect(isOutOfCredits(true, { status: "ok", credits: 1 })).toBe(false);
  });
});
