import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { FOOTER_COLUMNS, GET_STARTED, NAV_LINKS, showsFooter } from "./site";

const pageFor = (href: string) => (href === "/" ? "src/app/page.tsx" : path.join("src/app", href.split("#")[0], "page.tsx"));

describe("site links", () => {
  it("every internal link in the header and footer points to a page that exists", () => {
    const links = [...NAV_LINKS, GET_STARTED, ...FOOTER_COLUMNS.flatMap((c) => c.links)];
    for (const l of links) expect(existsSync(path.join(process.cwd(), pageFor(l.href))), `${l.label}: ${l.href}`).toBe(true);
  });

  it("the footer has the four columns", () => {
    expect(FOOTER_COLUMNS.map((c) => c.title)).toEqual(["Product", "Business", "Company", "Legal"]);
  });

  it("has no footer on the tool pages, and a footer on every other page", () => {
    for (const p of ["/tools", "/tools/redact", "/tools/explain-contract", "/tools/anything/else"]) expect(showsFooter(p), p).toBe(false);
    for (const p of ["/", "/pricing", "/about", "/legal/terms", "/privacy-and-trust", "/checkout/single", "/toolshed", "/business"]) expect(showsFooter(p), p).toBe(true);
  });

  it("the tool pages that exist are the ones under /tools", () => {
    for (const l of NAV_LINKS.concat(GET_STARTED).filter((l) => l.href.startsWith("/tools"))) expect(showsFooter(l.href)).toBe(false);
  });
});
