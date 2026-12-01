import { describe, expect, it } from "vitest";
import { downloadName, toPlainText } from "./export";

describe("toPlainText", () => {
  it("puts a page marker before each page", () => {
    expect(toPlainText([{ page: 1, text: "One" }, { page: 2, text: "Two" }])).toBe("--- Page 1 ---\n\nOne\n\n--- Page 2 ---\n\nTwo");
  });
  it("returns an empty string for no pages", () => {
    expect(toPlainText([])).toBe("");
  });
});

describe("downloadName", () => {
  it("swaps .pdf for -redacted.txt", () => {
    expect(downloadName("Lease.PDF")).toBe("Lease-redacted.txt");
  });
  it("removes characters that are not allowed in file names", () => {
    expect(downloadName('a/b:c*"d.pdf')).toBe("abcd-redacted.txt");
  });
  it("falls back to a plain name", () => {
    expect(downloadName(".pdf")).toBe("document-redacted.txt");
    expect(downloadName("")).toBe("document-redacted.txt");
  });
});
