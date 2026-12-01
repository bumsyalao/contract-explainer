import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { FOOTER_COLUMNS, GET_STARTED, NAV_LINKS } from "./site";

const pageFor = (href: string) => (href === "/" ? "src/app/page.tsx" : path.join("src/app", href.split("#")[0], "page.tsx"));

describe("site links", () => {
  it("every internal link in the header and footer points to a page that exists", () => {
    const links = [...NAV_LINKS, GET_STARTED, ...FOOTER_COLUMNS.flatMap((c) => c.links)];
    for (const l of links) expect(existsSync(path.join(process.cwd(), pageFor(l.href))), `${l.label}: ${l.href}`).toBe(true);
  });

  it("the footer has the four columns", () => {
    expect(FOOTER_COLUMNS.map((c) => c.title)).toEqual(["Product", "Business", "Company", "Legal"]);
  });
});
