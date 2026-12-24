import { describe, expect, it } from "vitest";
import type { RawAnalysis } from "@/lib/analysis/analyze";
import { SAMPLE_CACHE } from "@/lib/api/sample";
import type { AnalyzeResponse } from "@/lib/api/types";
import type { Clause } from "@/lib/segment/segment";
import { verifyAnalysis } from "@/lib/verify/verify";
import { groupTerms, summaryItems } from "./summary";

const sample = SAMPLE_CACHE.analysis as unknown as AnalyzeResponse;

type Term = AnalyzeResponse["keyTerms"]["key_terms"][number];
type Flag = AnalyzeResponse["flags"][number];
const at = (clause_id: string, start = 0) => ({ clause_id, page: 1, start, end: start + 5, relocated_from: null, quote: "words" });
const term = (category: Term["category"], start = 0): Term => ({ ...at("1", start), category, label: category, value: "x" });
const flag = (clause_id: string): Flag => ({ ...at(clause_id), category: "liability", severity: "high", title: "t", explanation: "e" });
const data = (flags: Flag[], key_terms: Term[]) => ({ flags, keyTerms: { document_type: "other" as const, summary: "", parties: [], key_terms } });
const labels = (d: Parameters<typeof summaryItems>[0]) => summaryItems(d).map((i) => i.label);

describe("the results summary", () => {
  it("counts clauses, deadlines and payment terms, with the right singular and plural", () => {
    expect(labels(data([flag("1"), flag("2"), flag("3")], [term("end_date"), term("notice_period", 9), term("payment_amount", 20)]))).toEqual([
      "3 clauses to check",
      "2 deadlines",
      "1 payment term",
    ]);
    expect(labels(data([flag("1")], [term("end_date"), term("deposit", 9), term("payment_schedule", 20)]))).toEqual(["1 clause to check", "1 deadline", "2 payment terms"]);
  });

  it("leaves out zero counts, and is empty when nothing was found", () => {
    expect(labels(data([], [term("payment_amount")]))).toEqual(["1 payment term"]);
    expect(labels(data([], [term("governing_law")]))).toEqual([]);
  });

  it("counts a clause once when it has two flags or is stored in pieces", () => {
    expect(labels(data([flag("4"), flag("4"), flag("4.part2"), flag("4-cont"), flag("4.1")], []))).toEqual(["2 clauses to check"]);
  });

  it("never counts a point that quote verification dropped", () => {
    const clauses: Clause[] = [{ id: "1", page: 1, text: "1. FEES. The Client will pay the Contractor USD 500 each month.", start: 0, end: 62 } as Clause];
    const real = "The Client will pay the Contractor USD 500 each month";
    const fake = "The Contractor shall pay an unlimited penalty at any time";
    const raw = {
      model: "m",
      keyTerms: {
        document_type: "other",
        summary: "",
        parties: [],
        key_terms: [
          { category: "payment_amount", label: "Fee", value: "USD 500", clause_id: "1", quote: real },
          { category: "payment_amount", label: "Made up", value: "x", clause_id: "1", quote: fake },
          { category: "end_date", label: "Made up", value: "x", clause_id: "1", quote: fake },
        ],
      },
      flags: {
        flags: [
          { clause_id: "1", quote: real, category: "payment_terms", severity: "low", title: "Real", explanation: "" },
          { clause_id: "2", quote: fake, category: "penalty", severity: "high", title: "Made up", explanation: "" },
        ],
      },
    } as unknown as RawAnalysis;
    const verified = verifyAnalysis(raw, clauses);
    expect(verified.dropped).toHaveLength(3);
    expect(labels(verified)).toEqual(["1 clause to check", "1 payment term"]);
  });

  it("matches what the page lists for the sample contract", () => {
    expect(labels(sample)).toEqual(["7 clauses to check", "3 deadlines", "3 payment terms"]);
  });
});

describe("the key term sections", () => {
  it("shows every term exactly once, in contract order inside each section", () => {
    const groups = groupTerms(sample.keyTerms.key_terms);
    expect(groups.map((g) => g.id)).toEqual(["deadlines", "payments", "other"]);
    expect(groups.flatMap((g) => g.terms)).toHaveLength(sample.keyTerms.key_terms.length);
    for (const g of groups) for (let i = 1; i < g.terms.length; i++) {
      const [a, b] = [g.terms[i - 1], g.terms[i]];
      expect(a.page < b.page || (a.page === b.page && a.start <= b.start)).toBe(true);
    }
  });
});
