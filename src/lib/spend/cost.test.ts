import { describe, expect, it } from "vitest";
import { getSpendLimits } from "./budget";
import { costMicros, estimateAnalysisMicros, estimateQuestionMicros, FALLBACK_PRICE, PRICES, SAFETY_MARGIN } from "./cost";

describe("cost", () => {
  it("prices tokens at the table's dollars per million, plus the safety margin, in micro-dollars", () => {
    // 1M input tokens at $0.15 is 150,000 micro-dollars.
    expect(costMicros("openai/gpt-oss-120b", 1_000_000, 0)).toBe(Math.ceil(150_000 * SAFETY_MARGIN));
    expect(costMicros("openai/gpt-oss-120b", 0, 1_000_000)).toBe(Math.ceil(600_000 * SAFETY_MARGIN));
  });

  it("never counts an unknown model as free", () => {
    expect(costMicros("some/new-model", 1_000_000, 0)).toBe(Math.ceil(FALLBACK_PRICE.input * 1_000_000 * SAFETY_MARGIN));
    expect(FALLBACK_PRICE.input).toBeGreaterThanOrEqual(Math.max(...Object.values(PRICES).map((p) => p.input)) / 1);
  });

  it("estimates a 30 page analysis at about a cent and a half or less, and a question at under half a cent", () => {
    const dense30 = 30 * 4500;
    const a = estimateAnalysisMicros("openai/gpt-oss-120b", dense30);
    expect(a).toBeGreaterThan(10_000);
    expect(a).toBeLessThan(25_000);
    expect(estimateQuestionMicros("openai/gpt-oss-120b", dense30)).toBeLessThan(8_000);
  });

  it("estimates more for a longer document", () => {
    expect(estimateAnalysisMicros("openai/gpt-oss-120b", 100_000)).toBeGreaterThan(estimateAnalysisMicros("openai/gpt-oss-120b", 10_000));
  });
});

describe("getSpendLimits", () => {
  it("defaults to $1.50 a day and $4 a month", () => {
    expect(getSpendLimits({})).toEqual({ dayMicros: 1_500_000, monthMicros: 4_000_000 });
  });
  it("reads dollars from the environment", () => {
    expect(getSpendLimits({ DAILY_SPEND_LIMIT_USD: "0.5", MONTHLY_SPEND_LIMIT_USD: "2" })).toEqual({ dayMicros: 500_000, monthMicros: 2_000_000 });
  });
  it("lets 0 pause everything, and ignores nonsense", () => {
    expect(getSpendLimits({ DAILY_SPEND_LIMIT_USD: "0" }).dayMicros).toBe(0);
    expect(getSpendLimits({ DAILY_SPEND_LIMIT_USD: "lots", MONTHLY_SPEND_LIMIT_USD: "-3" })).toEqual({ dayMicros: 1_500_000, monthMicros: 4_000_000 });
  });
  it("has a ceiling so a typo cannot remove the protection", () => {
    expect(getSpendLimits({ DAILY_SPEND_LIMIT_USD: "99999999" }).dayMicros).toBe(10_000 * 1_000_000);
  });
});
