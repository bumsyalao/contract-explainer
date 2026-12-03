import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * The type system, enforced. Every font size, weight and family anywhere in the CSS or the components must
 * come from the tokens in :root. A new one-off value fails this test.
 *
 *   sizes    only var(--text-xs | sm | base | lg | xl | 2xl | 3xl | display)
 *   weights  only 400, 500 or 600
 *   families only var(--font-serif) or var(--font-sans), plus monospace for code, plus var(--font-display),
 *            which is allowed only inside rules whose selectors all start with .home-page
 *
 * The token definitions themselves are custom properties (--text-sm: ...), not font-size declarations, so
 * they are not caught.
 */

const root = process.cwd();
const SIZE = /^var\(--text-(xs|sm|base|lg|xl|2xl|3xl|display)\)$/;
const WEIGHT = /^(400|500|600)$/;
const FAMILY = /^var\(--font-(serif|sans)\)$/;
const MONO = /^(ui-)?monospace\b/;

export type Violation = { prop: string; value: string };

const DISPLAY = /^var\(--font-display\)$/;

/** True when every selector in a rule's selector list starts with .home-page. */
const homeOnly = (selectorList: string) => selectorList.split(",").every((sel) => sel.trim().startsWith(".home-page"));

/** The font declarations in a piece of CSS that break the rules. */
export function cssViolations(css: string): Violation[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Violation[] = [];
  // Innermost rule blocks, so each declaration is checked together with the selectors it belongs to.
  for (const block of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = block[1];
    for (const m of (";" + block[2]).matchAll(/;\s*(font-size|font-weight|font-family|font)\s*:\s*([^;}]+)/g)) {
      const prop = m[1];
      const value = m[2].trim();
      const ok =
        (prop === "font-size" && SIZE.test(value)) ||
        (prop === "font-weight" && WEIGHT.test(value)) ||
        (prop === "font-family" && (FAMILY.test(value) || MONO.test(value) || (DISPLAY.test(value) && homeOnly(selectors)))) ||
        (prop === "font" && value === "inherit");
      if (!ok) out.push({ prop, value });
    }
  }
  return out;
}

/** Inline font styling in a component. Components get their type from classes, never from inline styles. */
export function tsxViolations(source: string): string[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  return [...text.matchAll(/\b(fontSize|fontWeight|fontFamily|font-size|font-weight|font-family)\b/g)].map((m) => m[1]);
}

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return files(full, ext);
    return ext.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

const cssFiles = files(path.join(root, "src"), /\.css$/);
const tsxFiles = files(path.join(root, "src"), /\.tsx$/);
const rel = (f: string) => path.relative(root, f);

describe("the checker itself", () => {
  it("accepts token sizes, allowed weights, token families, monospace and font: inherit", () => {
    const good = `a { font-size: var(--text-sm); font-weight: 500; font-family: var(--font-serif); }
      code { font-family: ui-monospace, Menlo, monospace; } button { font: inherit; }`;
    expect(cssViolations(good)).toEqual([]);
  });

  it("catches a raw size, a heavy weight, a stray family and a font shorthand", () => {
    expect(cssViolations("a { font-size: 0.9375rem }")).toEqual([{ prop: "font-size", value: "0.9375rem" }]);
    expect(cssViolations("a { font-size: clamp(1rem, 3vw, 2rem); }")).toHaveLength(1);
    expect(cssViolations("a { font-weight: 700; }")).toEqual([{ prop: "font-weight", value: "700" }]);
    expect(cssViolations("a { font-weight: bold; }")).toHaveLength(1);
    expect(cssViolations("a { font-weight: normal; }")).toHaveLength(1);
    expect(cssViolations('a { font-family: Georgia, serif; }')).toHaveLength(1);
    expect(cssViolations("a { font-family: var(--font-doc); }")).toHaveLength(1);
    expect(cssViolations("a { font: 12px/1.4 Arial; }")).toHaveLength(1);
  });

  it("sees a declaration on the same line as the brace, and ignores comments", () => {
    expect(cssViolations("a{font-size:14px}")).toHaveLength(1);
    expect(cssViolations("/* font-size: 14px; */ a { color: red; }")).toEqual([]);
  });

  it("allows the display font only inside .home-page rules", () => {
    expect(cssViolations(".home-page h1 { font-family: var(--font-display); }")).toEqual([]);
    expect(cssViolations(".home-page .a,\n.home-page .b { font-family: var(--font-display); }")).toEqual([]);
    expect(cssViolations("@media (min-width: 40rem) { .home-page .a { font-family: var(--font-display); } }")).toEqual([]);
  });

  it("rejects the display font anywhere else, including a mixed selector list", () => {
    expect(cssViolations("h1 { font-family: var(--font-display); }")).toEqual([{ prop: "font-family", value: "var(--font-display)" }]);
    expect(cssViolations(".pricing h1 { font-family: var(--font-display); }")).toHaveLength(1);
    expect(cssViolations(".home-page h1,\n.prose h1 { font-family: var(--font-display); }")).toHaveLength(1);
    expect(cssViolations(".wordmark { font-family: var(--font-display); }")).toHaveLength(1);
    expect(cssViolations(".not-home-page h1 { font-family: var(--font-display); }")).toHaveLength(1);
  });

  it("does not mistake a custom property or another property for a font declaration", () => {
    expect(cssViolations(":root { --text-sm: 0.875rem; --font-sans: Inter, sans-serif; } a { line-height: 1.5; }")).toEqual([]);
  });

  it("catches inline font styling in a component", () => {
    expect(tsxViolations("<p style={{ fontSize: 14 }} />")).toEqual(["fontSize"]);
    expect(tsxViolations('<text font-weight="700" />')).toEqual(["font-weight"]);
    expect(tsxViolations("// the font-size is set in CSS\n<p />")).toEqual([]);
  });
});

describe("the site follows the type system", () => {
  it("finds the stylesheet and the components to check", () => {
    expect(cssFiles.map(rel)).toContain("src/app/globals.css");
    expect(tsxFiles.length).toBeGreaterThan(20);
  });

  it("every font-size, font-weight and font-family in the CSS comes from the tokens", () => {
    for (const f of cssFiles) expect(cssViolations(readFileSync(f, "utf8")), rel(f)).toEqual([]);
  });

  it("no component sets a font size, weight or family inline", () => {
    for (const f of tsxFiles) expect(tsxViolations(readFileSync(f, "utf8")), rel(f)).toEqual([]);
  });
});

describe("the tokens", () => {
  const css = readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf("\n}\n", css.indexOf(":root {")));
  const token = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(rootBlock)?.[1].trim();

  it("defines exactly the eight sizes", () => {
    expect(token("text-xs")).toBe("0.75rem");
    expect(token("text-sm")).toBe("0.875rem");
    expect(token("text-base")).toBe("1rem");
    expect(token("text-lg")).toBe("1.125rem");
    expect(token("text-xl")).toBe("1.25rem");
    expect(token("text-2xl")).toBe("1.5rem");
    expect(token("text-3xl")).toBe("clamp(1.75rem, 3vw, 2.25rem)");
    expect(token("text-display")).toBe("clamp(2.5rem, 5.5vw, 3.75rem)");
    expect([...rootBlock.matchAll(/--text-([a-z0-9]+):/g)].map((m) => m[1])).toEqual(["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "display"]);
  });

  it("gives each size its line height", () => {
    expect(["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "display"].map((n) => token(`lh-${n}`))).toEqual(["1.4", "1.5", "1.6", "1.55", "1.35", "1.3", "1.2", "1.08"]);
  });

  it("defines the letter spacing", () => {
    expect(token("tracking-display")).toBe("-0.02em");
    expect(token("tracking-3xl")).toBe("-0.015em");
    expect(token("tracking-heading")).toBe("-0.01em");
    expect(token("tracking-label")).toBe("0.06em");
  });

  it("defines the spacing scale (4, 8, 12, 16, 24, 32, 48, 64, 96 px) and the radii", () => {
    const px = (n: number) => `${n / 16}rem`;
    [4, 8, 12, 16, 24, 32, 48, 64, 96].forEach((n, i) => expect(token(`space-${i + 1}`), `--space-${i + 1}`).toBe(px(n)));
    expect(token("radius-sm")).toBe("0.5rem");
    expect(token("radius-md")).toBe("0.75rem");
    expect(token("radius-lg")).toBe("1rem");
    expect(token("container")).toBe("72rem");
  });

  it("wraps the two next/font variables with fallbacks", () => {
    expect(token("font-sans")).toMatch(/^var\(--font-inter\), .*sans-serif$/);
    expect(token("font-serif")).toMatch(/^var\(--font-source-serif\), .*serif$/);
  });

  it("defines --font-display only on .home-page, never on :root", () => {
    expect(token("font-display")).toBeUndefined();
    expect(css).toMatch(/\.home-page \{\s*--font-display: var\(--font-fraunces\), var\(--font-source-serif\), [^;]*serif;\s*\}/);
  });

  it("uses the display font only for the home page headings, at weight 500", () => {
    const users = [...css.matchAll(/([^{}]+)\{([^{}]*font-family: var\(--font-display\)[^{}]*)\}/g)];
    expect(users.length).toBeGreaterThan(0);
    for (const [, sel, body] of users) {
      expect(homeOnly(sel), sel).toBe(true);
      expect(body, sel).toContain("font-weight: 500");
    }
    const selectors = users.flatMap(([, sel]) => sel.split(",").map((x) => x.trim()));
    expect(selectors).toEqual([".home-page .home__title", ".home-page .sechead__title", ".home-page .card__name", ".home-page .way h3"]);
  });

  it("keeps the wordmark on Source Serif 4, so the brand looks the same on every page", () => {
    expect(/\.wordmark \{[^}]*\}/.exec(css)?.[0]).toContain("font-family: var(--font-serif)");
    expect(css).not.toMatch(/\.home-page[^{]*\.wordmark/);
  });

  it("has one shared marker-band class, used by the wordmark and the home headline", () => {
    expect(css.match(/\n\.marker-band \{/g)).toHaveLength(1);
    expect(/\n\.marker-band \{[^}]*\}/.exec(css)?.[0]).toContain("linear-gradient(transparent 52%, var(--marker) 52%, var(--marker) 92%, transparent 92%)");
    expect(css).not.toContain("wordmark__f");
    expect(readFileSync(path.join(root, "src/components/shell/Wordmark.tsx"), "utf8")).toContain('className="marker-band"');
    expect(readFileSync(path.join(root, "src/app/page.tsx"), "utf8")).toMatch(/<span className="marker-band">understand<\/span>/);
  });

  it("highlights 'word for word' in the privacy section with the solid marker box", () => {
    const trust = readFileSync(path.join(root, "src/components/home/TrustSection.tsx"), "utf8");
    expect(trust).toMatch(/<span className="marker-fill">word for word<\/span>/);
    expect(/\n\.marker-fill \{[^}]*\}/.exec(css)?.[0]).toContain("background: var(--marker)");
  });

  it("shows the privacy points as plain columns on the desk colour, with a rule under the heading", () => {
    const block = (selector: string) => new RegExp(`\\n${selector.replace(/[.]/g, "\\.")} \\{[^}]*\\}`).exec(css)?.[0] ?? "";
    expect(block(".band--trust")).toContain("background: var(--desk)");
    expect(css.match(/\n\.trust \{[^}]*\}/g)?.join("")).toContain("border-top: 1px solid var(--line)");
    // The points are not cards: only .way has the box.
    expect(css).not.toMatch(/\.trust__point\s*\{[^}]*(border|background)/);
    expect(css).not.toMatch(/\.way,\s*\.trust__point/);
  });

  it("runs the closing banner the full width of the page, with its content in the shared container", () => {
    const block = (selector: string) => new RegExp(`\\n${selector.replace(/[.]/g, "\\.")} \\{[^}]*\\}`).exec(css)?.[0] ?? "";
    expect(block(".premium")).toContain("background: var(--ink)");
    expect(block(".premium__block")).not.toMatch(/background|border-radius|padding/);
    expect(block(".premium__inner")).toContain("max-width: var(--container)");
  });

  it("makes each scrolling pane a positioned container, so hidden labels cannot stretch the page past the footer", () => {
    // .sr-only is position: absolute. In a pane with overflow it must be contained by the pane, or it escapes the pane's
    // clipping and adds blank scrolling space below the footer (seen on the redaction review).
    const pane = /\n\.pane \{[^}]*\}/.exec(css)?.[0] ?? "";
    expect(pane).toContain("position: relative");
    expect(pane).toContain("overflow-y: auto");
    expect(/\n\.sr-only \{[^}]*\}/.exec(css)?.[0]).toContain("position: absolute");
  });

  it("sets headings, bold text and table headers explicitly, so browser defaults never apply", () => {
    expect(css).toMatch(/h1,\s*h2,\s*h3,\s*h4 \{[^}]*font-family: var\(--font-serif\);[^}]*font-weight: 500;/);
    for (const h of ["h1", "h2", "h3", "h4"]) expect(css, h).toMatch(new RegExp(`\\n${h} \\{[^}]*font-size: var\\(--text-`));
    expect(css).toMatch(/strong,\s*b \{[^}]*font-weight: 600;/);
    expect(css).toMatch(/\nth \{[^}]*font-weight: 500;/);
    expect(css).toMatch(/button,\s*input,\s*select,\s*textarea \{[^}]*font: inherit;/);
  });

  it("uses the serif at 500 for headings and 600 only for the wordmark", () => {
    const wordmark = /\.wordmark \{[^}]*\}/.exec(css)?.[0] ?? "";
    expect(wordmark).toContain("font-family: var(--font-serif)");
    expect(wordmark).toContain("font-weight: 600");
    // 600 on a serif rule is only allowed for the wordmark
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1].trim();
      if (/font-family: var\(--font-serif\)/.test(m[2]) && /font-weight: 600/.test(m[2])) expect(sel, "serif at 600").toBe(".wordmark");
    }
  });
});

describe("the fonts", () => {
  const fonts = readFileSync(path.join(root, "src/app/fonts.ts"), "utf8");
  const layout = readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");

  it("loads Inter and Source Serif 4 with next/font, so they are self-hosted", () => {
    expect(fonts).toMatch(/from "next\/font\/google"/);
    expect(fonts).toMatch(/Inter\(\{/);
    expect(fonts).toMatch(/Source_Serif_4\(\{/);
    expect(fonts).toMatch(/axes: \["opsz"\]/);
    expect(fonts.match(/display: "swap"/g)).toHaveLength(2);
    expect(fonts.match(/subsets: \["latin"\]/g)).toHaveLength(2);
  });

  it("puts both font variables on <html>", () => {
    expect(layout).toMatch(/<html lang="en" className=\{`\$\{inter\.variable\} \$\{sourceSerif\.variable\}`\}>/);
    expect(fonts).toContain('variable: "--font-inter"');
    expect(fonts).toContain('variable: "--font-source-serif"');
  });

  it("loads Fraunces in its own module, as a variable font with the optical-size axis and no fixed weight", () => {
    const home = readFileSync(path.join(root, "src/app/home-font.ts"), "utf8");
    expect(home).toMatch(/Fraunces\(\{/);
    expect(home).toContain('variable: "--font-fraunces"');
    expect(home).toContain('display: "swap"');
    expect(home).toContain('axes: ["opsz"]');
    expect(home).not.toMatch(/weight:/);
  });

  it("scopes Fraunces to the home page: only page.tsx imports it, and only the home <main> carries its variable and .home-page", () => {
    const importers = tsxFiles.filter((f) => /home-font/.test(readFileSync(f, "utf8"))).map(rel);
    expect(importers).toEqual(["src/app/page.tsx"]);
    expect(readFileSync(path.join(root, "src/app/page.tsx"), "utf8")).toMatch(/<main className=\{`home-page \$\{fraunces\.variable\}`\}>/);
    const users = tsxFiles.filter((f) => /home-page|fraunces/i.test(readFileSync(f, "utf8"))).map(rel);
    expect(users).toEqual(["src/app/page.tsx"]);
    expect(layout).not.toMatch(/fraunces/i);
    expect(fonts).not.toMatch(/Fraunces/);
  });

  it("never lets a link prefetch the home page, which would download its heading font on every other page", () => {
    for (const f of tsxFiles) {
      const text = readFileSync(f, "utf8").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      for (const tag of text.match(/<Link\b[^>]*\bhref="\/"[^>]*>/g) ?? []) expect(tag, rel(f)).toContain("prefetch={false}");
    }
  });

  it("never links to Google from the pages", () => {
    for (const f of [...tsxFiles, path.join(root, "src/app/globals.css")]) expect(readFileSync(f, "utf8"), rel(f)).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it("ships a headers file so fingerprinted files are cached for a year", () => {
    const headers = readFileSync(path.join(root, "public/_headers"), "utf8");
    expect(headers).toMatch(/\/_next\/static\/\*\s+Cache-Control: public, max-age=31536000, immutable/);
  });
});
