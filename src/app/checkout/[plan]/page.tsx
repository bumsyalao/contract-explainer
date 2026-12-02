import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutButton } from "@/components/billing/CheckoutButton";
import { PaymentsNotice } from "@/components/billing/PaymentsNotice";
import { analysesLabel, getPlan, PLANS, priceLabel } from "@/lib/billing/plans";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export function generateStaticParams() {
  return PLANS.map((p) => ({ plan: p.id }));
}

export default async function Page({ params }: PageProps<"/checkout/[plan]">) {
  const { plan: id } = await params;
  const plan = getPlan(id);
  if (!plan) notFound();

  return (
    <main className="checkout">
      <p className="checkout__back">
        <Link href="/pricing">Back to plans</Link>
      </p>
      <h1>Your order</h1>

      <section className="order" aria-labelledby="order-heading">
        <h2 id="order-heading">{plan.name}</h2>
        <p className="order__summary">{plan.summary}</p>
        <ul className="order__features">
          {plan.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <dl className="order__total">
          <div>
            <dt>Contract analyses</dt>
            <dd>{analysesLabel(plan)}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{priceLabel(plan)}</dd>
          </div>
        </dl>
      </section>

      {plan.purchasable ? (
        <>
          <PaymentsNotice />
          <CheckoutButton planId={plan.id} />
          <p className="checkout__fine">
            When payments open, you will pay on a separate page run by the payment provider. This site will not ask for card details. Amounts are in US dollars.
          </p>
        </>
      ) : plan.id === "free" ? (
        <>
          <p>The free plan needs no payment.</p>
          <Link href={plan.cta.href} className="btn btn--primary">
            {plan.cta.label}
          </Link>
        </>
      ) : (
        <>
          <p>Business plans are arranged with us, so there is nothing to pay online.</p>
          <Link href={plan.cta.href} className="btn btn--primary">
            {plan.cta.label}
          </Link>
        </>
      )}
    </main>
  );
}
