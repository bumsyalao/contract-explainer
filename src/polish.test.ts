import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { SAMPLE_CACHE } from "@/lib/api/sample";
import { pageMetadata, SITE_TITLE } from "@/lib/metadata";
import { questionLabel } from "@/lib/ui/labels";

/** The design polish rules in DECISIONS.md, D37, that can be checked from the source. */
const root = process.cwd();
const css = readFileSync(path.join(root, "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
const rule = (sel: string) => rules.filter((r) => r.sel === sel).map((r) => r.body).join("\n");

describe("shared links and search results", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(path.join(dir, n)).isDirectory() ? files(path.join(dir, n)) : n === "page.tsx" ? [path.join(dir, n)] : []));
  const pages = files(path.join(root, "src/app"));

  it("gives every page that can be shared its own title, description, address and picture", () => {
    for (const f of pages) {
      const text = readFileSync(f, "utf8");
      if (/robots: \{ index: false/.test(text)) continue;
      const route = `/${path.relative(path.join(root, "src/app"), path.dirname(f))}`;
      expect(text, route).toContain("pageMetadata({");
      expect(text, route).toContain(`path: "${route}"`);
    }
  });

  it("uses the page's own title in the shared link, not the home page's", () => {
    const m = pageMetadata({ title: "Pricing", description: "d", path: "/pricing" });
    expect(m.openGraph).toMatchObject({ title: "Pricing | Unwafffle", description: "d", url: "/pricing" });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "Pricing | Unwafffle" });
    expect(pageMetadata({ description: "d", path: "/" }).openGraph).toMatchObject({ title: SITE_TITLE });
  });

  it("ships a 1200 by 630 PNG with a text description", () => {
    const [image] = pageMetadata({ description: "d", path: "/" }).openGraph!.images as { url: string; alt: string }[];
    const file = path.join(root, "public", image.url);
    expect(existsSync(file)).toBe(true);
    const png = readFileSync(file);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(300_000);
    expect(image.alt.length).toBeGreaterThan(20);
  });
});

describe("the stylesheet", () => {
  it("keeps every colour a token, so shades cannot drift", () => {
    for (const { sel, body } of rules.filter((r) => r.sel !== ":root")) expect(body, sel).not.toMatch(/#[0-9a-f]{3,8}\b|\brgba?\(/i);
  });

  it("uses svh, which does not change when a phone's address bar hides", () => {
    expect(css).toMatch(/100svh/);
    expect(css).not.toMatch(/100d?vh\b/);
  });

  it("removes the focus ring only where the whole card shows it instead", () => {
    expect(rules.filter((r) => /outline:\s*(none|0)/.test(r.body)).map((r) => r.sel)).toEqual([".card__link:focus-visible"]);
    expect(rule(".card:has(.card__link:focus-visible)")).toMatch(/outline: 3px solid/);
  });

  it("keeps button labels on one line", () => {
    expect(rule(".btn")).toMatch(/white-space: nowrap/);
    for (const { question } of SAMPLE_CACHE.qa) expect(questionLabel(question).length, question).toBeLessThanOrEqual(38);
  });

  it("marks the active row without a border, so nothing in it moves", () => {
    for (const sel of ['.list > li[data-active="true"]', '.cite[data-active="true"]', '.aiwarn__item[data-active="true"]']) {
      expect(rule(sel), sel).toMatch(/background/);
      expect(rule(sel), sel).not.toMatch(/border|padding|margin/);
    }
  });

  it("hangs the opening quote mark outside the text", () => {
    expect(rule(".quote::before")).toMatch(/position: absolute;\s*right: 100%/);
    expect(rule(".quote")).not.toMatch(/padding|border/);
  });

  it("sets code and redaction labels with a slashed zero", () => {
    for (const sel of [".redacted", "code,\nkbd,\nsamp,\npre"]) expect(rule(sel), sel).toMatch(/monospace;\s*font-variant-numeric: slashed-zero/);
  });
});
