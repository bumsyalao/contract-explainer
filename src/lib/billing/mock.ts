import type { PlanId } from "./plans";
import { assertPurchasable, type BillingProvider, type CheckoutResult, type CreditBalance } from "./types";

/**
 * A fake provider for trying the screens on a laptop or in tests. It is never chosen in
 * production. "Checkout" goes straight to the success page, and nothing is charged or stored.
 */
export class MockProvider implements BillingProvider {
  readonly name = "mock";
  constructor(private credits: number = 0) {}

  async createCheckoutSession(planId: PlanId): Promise<CheckoutResult> {
    assertPurchasable(planId);
    return { status: "redirect", url: "/checkout/success" };
  }

  async getCreditBalance(): Promise<CreditBalance> {
    return { status: "ok", credits: this.credits };
  }
}
