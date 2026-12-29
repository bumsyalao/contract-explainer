import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
import { PaymentsNotice } from "@/components/billing/PaymentsNotice";
import { analysesLabel, PLANS, priceLabel } from "@/lib/billing/plans";

export const metadata = pageMetadata({
  title: "Pricing",
  description: "Plans for Unwafffle, in US dollars. Start free. Payments open soon.",
  path: "/pricing",
});

const FAQ = [
  {
    q: "What counts as one analysis?",
    a: "One run of Explain a contract on one document. It gives you the key terms and the flagged clauses. The redaction tool is not counted, and it stays free.",
  },
  {
    q: "Do questions use another analysis?",
    a: "No. Questions about a document you have analysed are part of that analysis. How long you can keep asking depends on the plan.",
  },
  {
    q: "Are my documents stored?",
    a: "No. Unwafffle does not save your documents or your questions. Read the details on the privacy and trust page.",
    link: { href: "/privacy-and-trust", label: "Privacy and trust" },
  },
  {
    q: "What about refunds?",
    a: "Refund terms are being prepared and will be listed here before payments open.",
  },
  {
    q: "Is this legal advice?",
    a: "No. Unwafffle explains what a document says in plain language. It does not tell you whether to sign.",
  },
  {
    q: "When can I pay?",
    a: "Payments open soon. Until then the free tools are open to everyone, and limits on the free plan start when accounts open.",
  },
];

export default function Page() {
  return (
    <main className="pricing">
      <header className="pricing__head">
        <h1>Plans</h1>
        <p>Start free. Pay only if you need more. Prices are in US dollars.</p>
      </header>

      <PaymentsNotice />

      <ul className="plans">
        {PLANS.map((p) => (
          <li key={p.id} className="plan">
            <h2 className="plan__name">{p.name}</h2>
            <p className="plan__price">{priceLabel(p)}</p>
            <p className="plan__summary">{p.summary}</p>
            <ul className="plan__features">
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Link href={p.cta.href} className={`btn ${p.purchasable ? "btn--primary" : "btn--secondary"} plan__cta`}>
              {p.cta.label}
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="compare-heading" className="compare">
        <h2 id="compare-heading">Compare plans</h2>
        <div className="compare__scroll" role="region" aria-label="Plan comparison table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Feature</span>
                </th>
                {PLANS.map((p) => (
                  <th key={p.id} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Price</th>
                {PLANS.map((p) => (
                  <td key={p.id}>{priceLabel(p)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Contract analyses</th>
                {PLANS.map((p) => (
                  <td key={p.id}>{analysesLabel(p)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Credits</th>
                {PLANS.map((p) => (
                  <td key={p.id}>{p.credits}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Redaction tool</th>
                {PLANS.map((p) => (
                  <td key={p.id}>Included</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Teams, invoicing and onboarding</th>
                {PLANS.map((p) => (
                  <td key={p.id}>{p.id === "business" ? "Included" : <span aria-label="Not included">-</span>}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="compare__note">Limits and credits are enforced once accounts open. Until then the free tools are open to everyone.</p>
      </section>

      <section aria-labelledby="faq-heading" className="faq">
        <h2 id="faq-heading">Questions</h2>
        {FAQ.map((f) => (
          <details key={f.q} className="faq__item">
            <summary>{f.q}</summary>
            <p>
              {f.a} {f.link && <Link href={f.link.href}>{f.link.label}</Link>}
            </p>
          </details>
        ))}
      </section>
    </main>
  );
}
