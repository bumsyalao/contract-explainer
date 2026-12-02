import { PURCHASABLE_PLAN_IDS, type PlanId } from "./plans";

export type CheckoutResult =
  | { status: "redirect"; url: string }
  | { status: "not_configured"; message: string };

export type CreditBalance =
  | { status: "ok"; credits: number }
  | { status: "not_configured"; message: string };

export class InvalidPlanError extends Error {
  constructor(public planId: string) {
    super("That plan cannot be bought online.");
    this.name = "InvalidPlanError";
  }
}

export interface BillingProvider {
  readonly name: string;
  /** Start a checkout for a plan. Returns where to send the person, or says payments are not set up. */
  createCheckoutSession(planId: PlanId): Promise<CheckoutResult>;
  /** The signed-in person's remaining analyses. There are no accounts yet, so this is not available. */
  getCreditBalance(): Promise<CreditBalance>;
}

/** Only these plans go through checkout. Free needs no payment, and Business is by contact. */
export function assertPurchasable(planId: string): asserts planId is PlanId {
  if (!(PURCHASABLE_PLAN_IDS as string[]).includes(planId)) throw new InvalidPlanError(planId);
}

