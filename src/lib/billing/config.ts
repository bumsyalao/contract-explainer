/**
 * Payments are off unless PAYMENTS_ENABLED is exactly "on". The default is off, so the current
 * behaviour of the site does not change until this is set.
 *
 * The routes read this at request time. Pages read it when the site is built, like LIVE_ANALYSIS.
 */
export function paymentsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.PAYMENTS_ENABLED?.trim().toLowerCase() === "on";
}
