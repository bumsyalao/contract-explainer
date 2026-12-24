import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { comingSoonTools, liveTools, type Tool } from "@/lib/tools/registry";
import { ToolShowcase } from "./ToolShowcase";

const render = (props = {}) => {
  const html = renderToStaticMarkup(createElement(ToolShowcase, props));
  const split = html.indexOf('class="next"');
  return { html, cards: split < 0 ? html : html.slice(0, split), next: split < 0 ? "" : html.slice(split) };
};

describe("the tools on the home page", () => {
  it("leads with the live tools as linked cards", () => {
    const { cards } = render();
    expect(cards.match(/class="card"/g)).toHaveLength(liveTools().length);
    for (const t of liveTools()) expect(cards).toContain(`href="${t.href}"`);
  });

  it("lists the rest under Coming next, with no links or buttons", () => {
    const { cards, next } = render();
    expect(next).toContain("Coming next");
    for (const t of comingSoonTools()) {
      expect(next).toContain(t.name);
      expect(cards).not.toContain(t.name);
    }
    expect(next).not.toMatch(/<a\b|<button\b|href=/);
  });

  it("has no filter tabs and no tool count", () => {
    expect(render().html).not.toMatch(/<button\b|Showing|aria-pressed/);
  });

  it("moves a tool up to the cards when its status changes, and drops the row when nothing is left in it", () => {
    const all: Tool[] = [...liveTools(), ...comingSoonTools()].map((t) => ({ ...t, status: "live" }));
    const { cards, next } = render({ live: all, soon: [] });
    expect(cards.match(/class="card"/g)).toHaveLength(all.length);
    expect(next).toBe("");
  });
});
