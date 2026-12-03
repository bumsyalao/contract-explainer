import { analyze } from "@/lib/analysis/analyze";
import type { LlmProvider } from "@/lib/llm/types";
import { guardClauses, type AiDirectedFinding } from "@/lib/safety/ai-directed";
import { extractPages } from "@/lib/pdf/extract";
import type { Page } from "@/lib/pdf/pages";
import { segment, type Clause } from "@/lib/segment/segment";
import { verifyAnalysis, type DropReason, type VerifiedAnalysis } from "@/lib/verify/verify";

/** What the browser receives. Contains the document text, so it is never stored server-side. */
export type AnalyzeResponse = {
  model: string;
  /** Full page text. quote offsets (start, end) index into these. */
  pages: Page[];
  clauses: Clause[];
  /** false when no numbered headings were found and we fell back to size chunks. */
  structured: boolean;
  /**
   * Text in the contract that is aimed at AI readers. It was hidden from the model, and the
   * user is warned about it. Found by fixed patterns, so a reworded plant could slip past.
   */
  aiDirectedText: AiDirectedFinding[];
  keyTerms: VerifiedAnalysis["keyTerms"];
  flags: VerifiedAnalysis["flags"];
  /** Counts only. The dropped quotes themselves stay on the server and are not returned. */
  droppedByReason: Partial<Record<DropReason, number>>;
  stats: VerifiedAnalysis["stats"];
  usage: { inputTokens: number; outputTokens: number; latencyMs: number };
  /**
   * Added by the route, not by the analysis. Needed to ask questions about this document. `questionsLeft` and `total`
   * come from the server's ledger. The sample has no ticket.
   */
  ticket?: { id: string; questionsLeft: number; total: number };
};

/**
 * Text pages in, verified analysis out. This is the path the browser uses: the person redacts
 * the text on their own device first, so the server only ever sees the redacted pages. The
 * pages returned are exactly the ones analysed, so highlight offsets match what is shown.
 */
export async function analyzeText(provider: LlmProvider, pages: Page[]): Promise<AnalyzeResponse> {
  const { clauses, structured } = segment(pages);
  const { findings: aiDirectedText } = guardClauses(clauses);
  const raw = await analyze(provider, clauses);
  const verified = verifyAnalysis(raw, clauses);

  const droppedByReason: AnalyzeResponse["droppedByReason"] = {};
  for (const d of verified.dropped) droppedByReason[d.reason] = (droppedByReason[d.reason] ?? 0) + 1;

  const a = raw.stats.keyTerms;
  const b = raw.stats.flags;
  return {
    model: raw.model,
    pages,
    clauses,
    structured,
    aiDirectedText,
    keyTerms: verified.keyTerms,
    flags: verified.flags,
    droppedByReason,
    stats: verified.stats,
    usage: {
      inputTokens: a.inputTokens + b.inputTokens,
      outputTokens: a.outputTokens + b.outputTokens,
      latencyMs: a.latencyMs + b.latencyMs,
    },
  };
}

/** PDF bytes in, verified analysis out. Everything stays in memory. Used by the evals and the PDF route. */
export async function analyzeDocument(provider: LlmProvider, pdf: Uint8Array): Promise<AnalyzeResponse> {
  const { pages } = await extractPages(pdf);
  return analyzeText(provider, pages);
}
