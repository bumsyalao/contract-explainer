/**
 * The seam for payments. The rest of the app talks to a BillingProvider and never to a payment
 * company directly. A Stripe provider will implement this interface later, with Stripe's hosted
 * Checkout page doing the card entry, so no card details ever touch this site.
 *
 * Today only NotConfiguredProvider exists in production. It says "Payments open soon".
 */
import { type PlanId } from "./plans";
import { paymentsEnabled } from "./config";
import { MockProvider } from "./mock";
import { assertPurchasable, type BillingProvider, type CheckoutResult, type CreditBalance } from "./types";

export * from "./types";

export const PAYMENTS_SOON = "Payments open soon.";

export class NotConfiguredProvider implements BillingProvider {
  readonly name = "not-configured";
  constructor(private message: string = PAYMENTS_SOON) {}

  async createCheckoutSession(planId: PlanId): Promise<CheckoutResult> {
    assertPurchasable(planId);
    return { status: "not_configured", message: this.message };
  }

  async getCreditBalance(): Promise<CreditBalance> {
    return { status: "not_configured", message: this.message };
  }
}

/**
 * Picks the provider from the environment.
 *  - PAYMENTS_ENABLED unset or not "on": payments are off.
 *  - "on": no real provider exists yet, so the person is told that payments are not set up.
 *  - BILLING_PROVIDER=mock outside production: a fake, for trying the screens locally.
 */
export function getBillingProvider(env: Record<string, string | undefined> = process.env): BillingProvider {
  if (!paymentsEnabled(env)) return new NotConfiguredProvider(PAYMENTS_SOON);
  if (env.BILLING_PROVIDER === "mock" && env.NODE_ENV !== "production") {
    const credits = Number(env.BILLING_MOCK_CREDITS ?? "0");
    return new MockProvider(Number.isFinite(credits) ? Math.max(0, Math.floor(credits)) : 0);
  }
  return new NotConfiguredProvider("Payments are switched on, but no payment provider is set up yet.");
}
