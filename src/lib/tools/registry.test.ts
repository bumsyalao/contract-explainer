import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { CATEGORIES, TOOLS, filterTools, getTool, liveTools, toolsIn, usedCategories } from "./registry";

const pageFor = (href: string) => path.join(process.cwd(), "src/app", href, "page.tsx");

describe("tool registry", () => {
  it("has unique ids and unique hrefs", () => {
    expect(new Set(TOOLS.map((t) => t.id)).size).toBe(TOOLS.length);
    expect(new Set(TOOLS.map((t) => t.href)).size).toBe(TOOLS.length);
  });

  it("every live tool has a page at its href", () => {
    for (const t of liveTools()) expect(existsSync(pageFor(t.href)), `${t.id}: ${t.href}`).toBe(true);
  });

  it("no coming-soon tool has a page yet, so it cannot be opened by mistake", () => {
    for (const t of TOOLS.filter((x) => x.status === "coming_soon")) expect(existsSync(pageFor(t.href)), t.id).toBe(false);
  });

  it("starts with Explain a contract and Redact personal details live", () => {
    expect(liveTools().map((t) => t.id)).toEqual(["explain-contract", "redact"]);
  });

  it("registers the five coming-soon tools, each saying what it will do", () => {
    const soon = TOOLS.filter((t) => t.status === "coming_soon");
    expect(soon.map((t) => t.id).sort()).toEqual(["compare-versions", "explain-clause", "key-dates", "plain-summary", "questions-before-signing"]);
    for (const t of soon) expect(t.willDo, t.id).toBeTruthy();
  });

  it("every tool is in a known category and the starting categories exist", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const t of TOOLS) expect(ids.has(t.category), t.id).toBe(true);
    expect([...ids]).toEqual(["understand", "privacy", "compare", "prepare"]);
    expect(usedCategories().length).toBe(4);
  });

  it("keeps card text short and plain", () => {
    for (const t of TOOLS) {
      expect(t.shortDescription.length, t.id).toBeLessThanOrEqual(95);
      expect(t.href.startsWith("/tools/"), t.id).toBe(true);
    }
  });

  it("looks tools up", () => {
    expect(getTool("redact")?.name).toBe("Redact personal details");
    expect(getTool("nope")).toBeUndefined();
    expect(toolsIn("privacy").map((t) => t.id)).toEqual(["redact"]);
  });

  it("filters by category and always puts live tools first", () => {
    expect(filterTools("all")).toHaveLength(TOOLS.length);
    expect(filterTools("all").slice(0, 2).map((t) => t.status)).toEqual(["live", "live"]);
    expect(filterTools("privacy").map((t) => t.id)).toEqual(["redact"]);
    expect(filterTools("understand")[0].id).toBe("explain-contract");
    for (const c of CATEGORIES) {
      const list = filterTools(c.id);
      expect(list.length, c.id).toBeGreaterThan(0);
      expect(list.every((t) => t.category === c.id)).toBe(true);
    }
  });
});
