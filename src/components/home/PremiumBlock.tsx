import Link from "next/link";

export function PremiumBlock() {
  return (
    <section className="premium" aria-labelledby="premium-heading">
      <div className="premium__inner">
        <div className="premium__block">
          <div>
            <h2 className="sechead__title" id="premium-heading">
              Less waffle, more clarity
            </h2>
            <p className="premium__line">The free tools let you try Unwafffle. Paid plans cover single documents, a pack of five, and a monthly plan. Payments open soon.</p>
          </div>
          <Link href="/pricing" className="btn btn--primary">
            See plans
          </Link>
        </div>
      </div>
    </section>
  );
}
