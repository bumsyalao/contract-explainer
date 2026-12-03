import { BudgetReachedError } from "@/lib/api/errors";
import { InvalidModelOutputError } from "@/lib/analysis/call";
import { DocumentTooLongError } from "@/lib/analysis/analyze";
import { ProviderError, RateLimitError } from "@/lib/llm/types";
import { getSpendLimits } from "./budget";
import type { Ledger } from "./ledger-core";

/** Hold back an estimated cost, or stop with a friendly error if it would pass the daily or monthly ceiling. */
export async function reserveOrStop(ledger: Ledger, micros: number, env: Record<string, string | undefined> = process.env): Promise<void> {
  const r = await ledger.reserve(micros, getSpendLimits(env));
  if (!r.ok) throw new BudgetReachedError(r.scope);
}

/**
 * Whether a failed call can be given its money back. A call that never reached the model, or that the provider
 * refused, used no tokens. When the model did run (its answer was unusable), the tokens were spent, so the
 * estimate stays. An error we do not recognise also stays, to be safe.
 */
export function wasNotBilled(err: unknown): boolean {
  if (err instanceof InvalidModelOutputError) return false;
  return err instanceof ProviderError || err instanceof RateLimitError || err instanceof DocumentTooLongError;
}

/** Ledger corrections must never turn a finished answer into an error, so a failure here is only logged. */
export async function quietly(work: () => Promise<unknown>): Promise<void> {
  try {
    await work();
  } catch (err) {
    console.error(`[spend] ${err instanceof Error ? err.name : "error"}`);
  }
}

/** Whether the clauses sent are exactly the saved sample, which needs no ticket (it is public and tiny). */
export function sameClauses(a: { id: string; text: string }[], b: { id: string; text: string }[]): boolean {
  return a.length === b.length && a.every((c, i) => c.id === b[i].id && c.text === b[i].text);
}
