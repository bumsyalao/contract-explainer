import { describe, expect, it } from "vitest";
import { approxPages, DEFAULT_LIMITS, getLimits, LIMIT_CEILINGS, maxBodyBytes, maxClauses, questionsLeft } from "./limits";

describe("getLimits", () => {
  it("uses the free-tier defaults when nothing is set", () => {
    expect(getLimits({})).toEqual({ maxDocumentTokens: 2000, maxPages: 40, maxUploadMb: 4, maxQuestions: 5 });
  });

  it("reads values from the environment", () => {
    expect(getLimits({ MAX_DOCUMENT_TOKENS: "12000", MAX_PAGES: "120", MAX_UPLOAD_MB: "20" })).toEqual({ maxDocumentTokens: 12000, maxPages: 120, maxUploadMb: 20, maxQuestions: 5 });
  });

  it("reads the public mirrors for the browser, and the server value wins when both exist", () => {
    expect(getLimits({ NEXT_PUBLIC_MAX_PAGES: "80", NEXT_PUBLIC_MAX_UPLOAD_MB: "10" })).toMatchObject({ maxPages: 80, maxUploadMb: 10 });
    expect(getLimits({ MAX_PAGES: "60", NEXT_PUBLIC_MAX_PAGES: "80" }).maxPages).toBe(60);
  });

  it("falls back to the default for empty, zero, negative or non-numeric values", () => {
    for (const v of ["", "  ", "0", "-5", "abc", "NaN", "Infinity"]) {
      expect(getLimits({ MAX_DOCUMENT_TOKENS: v }).maxDocumentTokens, v).toBe(DEFAULT_LIMITS.maxDocumentTokens);
    }
  });

  it("rounds down to whole numbers and clamps to the ceilings", () => {
    expect(getLimits({ MAX_PAGES: "12.9" }).maxPages).toBe(12);
    expect(getLimits({ MAX_DOCUMENT_TOKENS: "999999999" }).maxDocumentTokens).toBe(LIMIT_CEILINGS.maxDocumentTokens);
    expect(getLimits({ MAX_PAGES: "99999" }).maxPages).toBe(LIMIT_CEILINGS.maxPages);
    expect(getLimits({ MAX_UPLOAD_MB: "9999" }).maxUploadMb).toBe(LIMIT_CEILINGS.maxUploadMb);
  });
});

describe("derived limits", () => {
  it("describes the default budget as about 7 pages", () => {
    expect(approxPages(2000)).toBe(7);
    expect(approxPages(1)).toBe(1);
    expect(approxPages(20000)).toBe(70);
  });

  it("never lets the body cap fall below the old fixed size or exceed 8 MB", () => {
    expect(maxBodyBytes(DEFAULT_LIMITS)).toBe(512 * 1024);
    expect(maxBodyBytes({ ...DEFAULT_LIMITS, maxDocumentTokens: 60_000 })).toBe(720_000);
    expect(maxBodyBytes({ ...DEFAULT_LIMITS, maxDocumentTokens: 10_000_000 })).toBe(8 * 1024 * 1024);
  });

  it("scales the clause cap with the page limit, between 300 and 2400", () => {
    expect(maxClauses(DEFAULT_LIMITS)).toBe(320);
    expect(maxClauses({ ...DEFAULT_LIMITS, maxPages: 5 })).toBe(300);
    expect(maxClauses({ ...DEFAULT_LIMITS, maxPages: 300 })).toBe(2400);
  });
});

describe("question limit", () => {
  it("defaults to 5, can be raised, and has a ceiling", () => {
    expect(getLimits({}).maxQuestions).toBe(5);
    expect(getLimits({ MAX_QUESTIONS: "8" }).maxQuestions).toBe(8);
    expect(getLimits({ NEXT_PUBLIC_MAX_QUESTIONS: "12" }).maxQuestions).toBe(12);
    expect(getLimits({ MAX_QUESTIONS: "99999" }).maxQuestions).toBe(LIMIT_CEILINGS.maxQuestions);
    expect(getLimits({ MAX_QUESTIONS: "0" }).maxQuestions).toBe(5);
    expect(getLimits({ MAX_QUESTIONS: "many" }).maxQuestions).toBe(5);
  });
  it("counts what is left and never goes below zero", () => {
    expect(questionsLeft(5, 0)).toBe(5);
    expect(questionsLeft(5, 3)).toBe(2);
    expect(questionsLeft(5, 5)).toBe(0);
    expect(questionsLeft(5, 9)).toBe(0);
  });
});
