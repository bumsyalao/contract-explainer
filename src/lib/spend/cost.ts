/**
 * What the AI calls cost, in micro-dollars (millionths of a dollar), so the ledger only ever adds whole numbers.
 *
 * A price quoted in dollars per million tokens is the same number as micro-dollars per token, so
 * cost = input tokens x input price + output tokens x output price.
 */

/** Groq list prices in USD per 1M tokens (console.groq.com/docs/models, 2026-11-23). The evals read this table too. */
export const PRICES: Record<string, { input: number; output: number }> = {
  "openai/gpt-oss-120b": { input: 0.15, output: 0.6 },
  "openai/gpt-oss-20b": { input: 0.075, output: 0.3 },
  "qwen/qwen3.8-27b": { input: 0.8, output: 4.0 },
};

/** Used for a model that is not in the table, so a new model is never counted as free. Deliberately high. */
export const FALLBACK_PRICE = { input: 1.0, output: 4.0 };

/** Added to the measured cost, because retries and hidden reasoning are not always in the token counts. */
export const SAFETY_MARGIN = 1.15;

export const priceFor = (model: string) => PRICES[model] ?? FALLBACK_PRICE;

/** The cost of a call from its token counts, rounded up. */
export function costMicros(model: string, inputTokens: number, outputTokens: number): number {
  const p = priceFor(model);
  return Math.ceil((inputTokens * p.input + outputTokens * p.output) * SAFETY_MARGIN);
}

/**
 * Real tokens per character, measured on the saved eval runs (a bit above the 0.25 the size limit assumes).
 * The prompt and rules add a fixed amount to each call.
 */
const TOKENS_PER_CHAR = 0.27;
const ANALYSIS_PROMPT_TOKENS = 2450; // both calls together
const QUESTION_PROMPT_TOKENS = 1100;

/** Held back before an analysis runs. Generous on output, because the reasoning tokens vary. Settled to the real cost afterwards. */
export function estimateAnalysisMicros(model: string, documentChars: number): number {
  const input = ANALYSIS_PROMPT_TOKENS + 2 * documentChars * TOKENS_PER_CHAR; // each of the two calls carries the whole document
  return costMicros(model, input, 8000);
}

/** Held back before a question runs. A question re-sends the whole document. */
export function estimateQuestionMicros(model: string, documentChars: number): number {
  return costMicros(model, QUESTION_PROMPT_TOKENS + documentChars * TOKENS_PER_CHAR, 1000);
}
