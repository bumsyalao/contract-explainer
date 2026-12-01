import type { CreditBalance } from "./types";

/**
 * The paywall shows only when payments are on AND the balance is known AND it is zero.
 * An unknown balance (no accounts yet, no provider) never blocks anyone.
 */
export function isOutOfCredits(paymentsOn: boolean, balance: CreditBalance | null): boolean {
  return paymentsOn && balance?.status === "ok" && balance.credits <= 0;
}
