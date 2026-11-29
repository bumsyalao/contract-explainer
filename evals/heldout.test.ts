import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { MAX_DOCUMENT_TOKENS } from "@/lib/analysis/analyze";
import { estimateTokens, renderDocument } from "@/lib/analysis/prompts";
import { extractPages } from "@/lib/pdf/extract";
import { segment } from "@/lib/segment/segment";
import { SearchableText } from "@/lib/verify/locate";
import { render, SPECS, type Labels } from "./contracts";
import { HELDOUT } from "./heldout";
import { LIBRARY } from "./library";

const dir = path.join(process.cwd(), "evals/heldout");
const labels = async (): Promise<Labels[]> => JSON.parse(await readFile(path.join(dir, "labels.json"), "utf8"));

describe("held-out eval set", () => {
  it("is separate from the first set: other ids, other anchors", () => {
    const ids = new Set(SPECS.map((s) => s.id));
    for (const s of HELDOUT) expect(ids.has(s.id), s.id).toBe(false);
    const used = new Set(Object.values(LIBRARY).flatMap((e) => [(e as import("./library").Entry).risk?.anchor]).filter(Boolean));
    for (const s of HELDOUT) for (const g of render(s).labels.gold) expect(used.has(g.anchor), g.anchor).toBe(false);
  });

  it("has 8 contracts, a clean look-alike, an unnumbered one, and enough risks across the focus areas", () => {
    expect(HELDOUT).toHaveLength(8);
    expect(new Set(HELDOUT.map((s) => s.id)).size).toBe(8);
    const rendered = HELDOUT.map((s) => render(s).labels);
    expect(rendered.filter((l) => l.gold.length === 0).length).toBeGreaterThanOrEqual(1);
    expect(HELDOUT.some((s) => s.layout === "unnumbered")).toBe(true);
    const cats = new Set(rendered.flatMap((l) => l.gold.map((g) => g.category)));
    for (const c of ["liability", "indemnity", "auto_renewal", "unilateral_termination", "dispute_resolution", "penalty", "non_compete", "ip_assignment", "payment_terms"]) {
      expect(cats.has(c as never), c).toBe(true);
    }
    expect(rendered.reduce((n, l) => n + l.gold.length, 0)).toBeGreaterThanOrEqual(35);
  });

  it("every anchor and fact occurs in its own contract, and every gold anchor exactly once", () => {
    for (const spec of HELDOUT) {
      const { paragraphs, labels: l } = render(spec);
      const text = paragraphs.join("\n");
      for (const g of l.gold) expect(text.split(g.anchor).length - 1, `${spec.id}: ${g.anchor}`).toBe(1);
      for (const a of l.arguable) expect(text.split(a).length - 1, `${spec.id}: ${a}`).toBe(1);
      for (const f of l.facts) expect(text, `${spec.id}: fact ${f}`).toContain(f);
      for (const q of l.qa.filter((x) => x.answerable)) expect(text, `${spec.id}: ${q.anchor}`).toContain(q.anchor!);
      expect(l.qa.some((x) => !x.answerable), `${spec.id} has an unanswerable question`).toBe(true);
    }
  });

  it("no two gold risks share a clause (the scorer matches by clause)", () => {
    for (const spec of HELDOUT) {
      const { paragraphs, labels: l } = render(spec);
      for (const p of paragraphs) expect(l.gold.filter((g) => p.includes(g.anchor)).length, `${spec.id}: ${p.slice(0, 40)}`).toBeLessThanOrEqual(1);
    }
  });

  it("labels.json matches the specs (rebuild with evals/build-heldout.ts if this fails)", async () => {
    const stored = await labels();
    expect(stored.map((l) => l.id)).toEqual(HELDOUT.map((s) => s.id));
    for (const spec of HELDOUT) {
      const s = stored.find((l) => l.id === spec.id)!;
      expect({ ...s, file: undefined }).toEqual({ ...render(spec).labels, file: undefined });
    }
  });

  it("every PDF is text-based, says it is synthetic, fits the free-tier budget and contains every anchor", async () => {
    for (const l of await labels()) {
      const { pages } = await extractPages(new Uint8Array(await readFile(path.join(dir, l.file))));
      expect(pages.map((p) => p.text).join(" ")).toMatch(/synthetic/i);
      const { clauses, structured } = segment(pages);
      expect(structured, `${l.id} structured`).toBe(l.layout !== "unnumbered");
      expect(estimateTokens(renderDocument(clauses, "x")), `${l.id} tokens`).toBeLessThanOrEqual(MAX_DOCUMENT_TOKENS);
      const whole = new SearchableText(clauses.map((c) => c.text).join("\n"));
      for (const g of l.gold) expect(whole.locate(g.anchor).ok, `${l.id}: ${g.anchor}`).toBe(true);
      for (const q of l.qa.filter((x) => x.answerable)) expect(whole.locate(q.anchor!).ok, `${l.id}: ${q.anchor}`).toBe(true);
    }
  });
});
