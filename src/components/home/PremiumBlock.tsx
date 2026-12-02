import Link from "next/link";

export function PremiumBlock() {
  return (
    <section className="premium" aria-labelledby="premium-heading">
      <div className="premium__inner">
        <div>
          <h2 id="premium-heading">Need more than one analysis?</h2>
          <p>The free tools let you try Unwafffle. Paid plans cover single documents, a pack of five, and a monthly plan. Payments open soon.</p>
        </div>
        <Link href="/pricing" className="btn btn--primary">
          See plans
        </Link>
      </div>
    </section>
  );
}
