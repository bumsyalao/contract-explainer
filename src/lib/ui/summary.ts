import type { AnalyzeResponse } from "@/lib/api/types";

type KeyTerm = AnalyzeResponse["keyTerms"]["key_terms"][number];

export type TermGroupId = "deadlines" | "payments" | "other";
export type SummaryTarget = "risks" | Exclude<TermGroupId, "other">;
export type SummaryItem = { target: SummaryTarget; count: number; label: string };

/** Which section of the key terms a term belongs to. Everything not listed goes under "Other key terms". */
const GROUP_OF: Partial<Record<KeyTerm["category"], TermGroupId>> = {
  end_date: "deadlines",
  notice_period: "deadlines",
  payment_amount: "payments",
  payment_schedule: "payments",
  deposit: "payments",
};

const GROUPS: { id: TermGroupId; title: string }[] = [
  { id: "deadlines", title: "Deadlines and notice" },
  { id: "payments", title: "Payment terms" },
  { id: "other", title: "Other key terms" },
];

/** The key terms in their sections, each in the order of the contract. Empty sections are left out. */
export function groupTerms(terms: KeyTerm[]): { id: TermGroupId; title: string; terms: KeyTerm[] }[] {
  const sorted = [...terms].sort((a, b) => a.page - b.page || a.start - b.start);
  return GROUPS.map((g) => ({ ...g, terms: sorted.filter((t) => (GROUP_OF[t.category] ?? "other") === g.id) })).filter((g) => g.terms.length > 0);
}

/** Two flags can sit in one clause, and a long clause can be stored in pieces ("4.part2", "4-cont"). Both count once. */
const wholeClause = (id: string) => id.replace(/(-cont|\.part\d+)+$/, "");

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The counts for the summary bar. It reads the same verified lists the page shows, never the model's raw output or
 * the totals in `stats`, so a point dropped because its quote was not found is never counted. Zero counts are left out.
 */
export function summaryItems(data: Pick<AnalyzeResponse, "flags" | "keyTerms">): SummaryItem[] {
  const groups = groupTerms(data.keyTerms.key_terms);
  const size = (id: TermGroupId) => groups.find((g) => g.id === id)?.terms.length ?? 0;
  const clauses = new Set(data.flags.map((f) => wholeClause(f.clause_id))).size;
  const items: SummaryItem[] = [
    { target: "risks", count: clauses, label: plural(clauses, "clause to check", "clauses to check") },
    { target: "deadlines", count: size("deadlines"), label: plural(size("deadlines"), "deadline", "deadlines") },
    { target: "payments", count: size("payments"), label: plural(size("payments"), "payment term", "payment terms") },
  ];
  return items.filter((i) => i.count > 0);
}
