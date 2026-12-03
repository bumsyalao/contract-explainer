/**
 * The spending ceilings, set from the environment in US dollars and read at request time.
 *
 *   DAILY_SPEND_LIMIT_USD    default 1.50. Analysis and questions pause for the rest of the (UTC) day once it is reached.
 *   MONTHLY_SPEND_LIMIT_USD  default 4.00. Pauses for the rest of the (UTC) month. Keep it under the cap you set in the
 *                            AI provider's console, because our count is an estimate and theirs is the real bill.
 *
 * 0 pauses all AI use. A value that is not a number falls back to the default.
 */
type Env = Record<string, string | undefined>;

export const DEFAULT_DAILY_USD = 1.5;
export const DEFAULT_MONTHLY_USD = 4;
const CEILING_USD = 10_000;

function dollars(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, CEILING_USD);
}

export type SpendLimits = { dayMicros: number; monthMicros: number };

export function getSpendLimits(env: Env = process.env): SpendLimits {
  return {
    dayMicros: Math.round(dollars(env.DAILY_SPEND_LIMIT_USD, DEFAULT_DAILY_USD) * 1_000_000),
    monthMicros: Math.round(dollars(env.MONTHLY_SPEND_LIMIT_USD, DEFAULT_MONTHLY_USD) * 1_000_000),
  };
}
