/**
 * The plans, in US dollars. These are placeholders the owner will adjust, so every price lives here
 * and nowhere else. Prices are whole cents to avoid rounding errors.
 *
 * Nothing here takes a payment. See provider.ts for how payment will be added.
 */

export type PlanId = "free" | "single" | "pack5" | "pro" | "business";

export type Plan = {
  id: PlanId;
  name: string;
  /** In cents. `null` means "contact us". */
  priceCents: number | null;
  /** How the price recurs. `null` for free and contact plans. */
  interval: "once" | "month" | null;
  /** How many analyses the plan includes, and how often. */
  analyses: { count: number; per: "once" | "month" } | null;
  /** One line under the name. */
  summary: string;
  /** What is included, as a short list. */
  features: string[];
  /** For the comparison table. */
  credits: string;
  /** Whether the plan can be bought through checkout. */
  purchasable: boolean;
  /** Where the call to action goes, and what it says. */
  cta: { label: string; href: string };
};

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    priceCents: 0,
    interval: null,
    analyses: { count: 1, per: "once" },
    summary: "Try it on one document.",
    features: ["1 contract analysis", "The redaction tool, as often as you like"],
    credits: "Not applicable",
    purchasable: false,
    cta: { label: "Try it free", href: "/tools/explain-contract" },
  },
  {
    id: "single",
    name: "Single",
    priceCents: 600,
    interval: "once",
    analyses: { count: 1, per: "once" },
    summary: "One document, with time to ask questions.",
    features: ["1 contract analysis", "Ask questions for 7 days", "The redaction tool"],
    credits: "Used once",
    purchasable: true,
    cta: { label: "Choose Single", href: "/checkout/single" },
  },
  {
    id: "pack5",
    name: "5-pack",
    priceCents: 1900,
    interval: "once",
    analyses: { count: 5, per: "once" },
    summary: "Five documents, use them whenever.",
    features: ["5 contract analyses", "Credits do not expire", "The redaction tool"],
    credits: "Do not expire",
    purchasable: true,
    cta: { label: "Choose 5-pack", href: "/checkout/pack5" },
  },
  {
    id: "pro",
    name: "Pro",
    priceCents: 1200,
    interval: "month",
    analyses: { count: 15, per: "month" },
    summary: "A regular flow of documents.",
    features: ["15 contract analyses a month", "The redaction tool"],
    credits: "Renew each month",
    purchasable: true,
    cta: { label: "Choose Pro", href: "/checkout/pro" },
  },
  {
    id: "business",
    name: "Business",
    priceCents: null,
    interval: null,
    analyses: null,
    summary: "For teams.",
    features: ["Teams", "Invoicing", "Onboarding"],
    credits: "Agreed with you",
    purchasable: false,
    cta: { label: "Contact us", href: "/business" },
  },
];

export const PURCHASABLE_PLAN_IDS = PLANS.filter((p) => p.purchasable).map((p) => p.id);

export const getPlan = (id: string): Plan | undefined => PLANS.find((p) => p.id === id);

export const isPlanId = (id: unknown): id is PlanId => typeof id === "string" && PLANS.some((p) => p.id === id);

/** "$6", "$19", "$12". Whole dollars show no cents. */
export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** The price as people read it: "Free", "$6", "$12 a month", "Contact us". */
export function priceLabel(plan: Plan): string {
  if (plan.priceCents === null) return "Contact us";
  if (plan.priceCents === 0) return "Free";
  return plan.interval === "month" ? `${formatUsd(plan.priceCents)} a month` : formatUsd(plan.priceCents);
}

/** "1 analysis", "5 analyses", "15 analyses a month". */
export function analysesLabel(plan: Plan): string {
  if (!plan.analyses) return "Agreed with you";
  const n = plan.analyses.count;
  return `${n} ${n === 1 ? "analysis" : "analyses"}${plan.analyses.per === "month" ? " a month" : ""}`;
}
