import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { SAMPLE_CACHE } from "@/lib/api/sample";
import type { AnalyzeResponse } from "@/lib/api/types";
import { Findings } from "./Findings";

const data = SAMPLE_CACHE.analysis as unknown as AnalyzeResponse;
const html = renderToStaticMarkup(createElement(Findings, { data, saved: null, liveEnabled: false, labels: [], activeKey: null, onShow: () => {} }));

describe("the results view", () => {
  it("has one summary bar, above the tabs, made of buttons", () => {
    expect(html.match(/class="glance"/g)).toHaveLength(1);
    expect(html.indexOf('class="glance"')).toBeLessThan(html.indexOf('role="tablist"'));
    expect([...html.matchAll(/class="glance__link">([^<]+)</g)].map((m) => m[1])).toEqual(["7 clauses to check", "3 deadlines", "3 payment terms"]);
  });

  it("has a place for each count to scroll to", () => {
    for (const id of ["panel-risks", "group-deadlines", "group-payments"]) expect(html, id).toMatch(new RegExp(` id="[^"]*-${id}"`));
  });

  it("marks every flagged clause with its level in words and in its class", () => {
    const badges = [...html.matchAll(/class="risk risk--(high|medium|low)".*?class="risk__sev">(\w+) risk</g)];
    expect(badges).toHaveLength(data.flags.length);
    for (const [, level, word] of badges) expect(word.toLowerCase()).toBe(level);
  });
});

/** WCAG 2 contrast ratio between two hex colours. */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("colour contrast (WCAG AA)", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const token = (name: string): string => {
    const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(css)![1].trim();
    const ref = /^var\(--([\w-]+)\)$/.exec(value);
    return ref ? token(ref[1]) : value;
  };

  it("measures contrast correctly", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 1);
  });

  it("gives body text, quotes and grey labels at least 4.5 to 1 on every background", () => {
    for (const text of ["ink", "ink-soft", "action"]) for (const bg of ["paper", "panel", "desk"]) expect(contrast(token(text), token(bg)), `${text} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });

  it("gives each risk level a badge at 4.5 to 1 and a border at 3 to 1", () => {
    for (const level of ["high", "medium", "low"]) {
      expect(contrast(token("paper"), token(level)), `${level} badge`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(level), token("panel")), `${level} border`).toBeGreaterThanOrEqual(3);
    }
  });
});
