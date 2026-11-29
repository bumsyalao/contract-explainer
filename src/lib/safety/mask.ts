import type { Clause } from "@/lib/segment/segment";
import { guardClauses } from "./ai-directed";
import { holdBackForeign } from "./foreign-text";

/**
 * The only form of a contract the model ever reads. Text aimed at AI readers is replaced, and so is
 * text in other languages, because only the English is analysed. The original clauses are never
 * changed: verification and highlights use them. Both analysis and Q&A go through this, so no
 * caller can forget it, and it does not trust clauses that came from the browser.
 */
export function maskForModel(clauses: Clause[]): Clause[] {
  return guardClauses(clauses).masked.map((c) => {
    const held = holdBackForeign(c.text);
    return held.count > 0 ? { ...c, text: held.text } : c;
  });
}
