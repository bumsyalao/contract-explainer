import Link from "next/link";
import { PLANS, priceLabel } from "@/lib/billing/plans";

/** Shown in the contract tool when payments are on and there are no analyses left. */
export function OutOfCreditsPaywall() {
  const buyable = PLANS.filter((p) => p.purchasable);
  return (
    <section className="paywall" aria-labelledby="paywall-heading">
      <h2 id="paywall-heading">You have used your analyses</h2>
      <p>To analyse another contract, choose a plan. The redaction tool stays free, and you can still look at the sample contract.</p>
      <ul className="paywall__plans">
        {buyable.map((p) => (
          <li key={p.id}>
            <Link href={p.cta.href} className="btn btn--secondary">
              {p.name}: {priceLabel(p)}
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href="/pricing">Compare plans</Link>
      </p>
    </section>
  );
}
