import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteFooter } from "./SiteFooter";

describe("the footer's last line", () => {
  const html = renderToStaticMarkup(createElement(SiteFooter));
  const legal = html.match(/<p class="site-footer__legal">([\s\S]*?)<\/p>/)?.[1] ?? "";

  it("starts with the copyright sign and 2026", () => {
    expect(legal.startsWith("© 2026 ")).toBe(true);
  });

  it("links the company name to its own site", () => {
    expect(legal).toContain('<a href="https://darvistatech.com">DarVista Tech Consultancy FZ-LLC</a>');
  });

  it("keeps the rights notice, without an em dash", () => {
    expect(legal).toContain("All rights reserved.");
    expect(legal).not.toContain("—");
  });
});
