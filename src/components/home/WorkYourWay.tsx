import Link from "next/link";
import { SectionHeading } from "./SectionHeading";

const WAYS = [
  {
    title: "Individuals",
    text: "Reading a lease, a job offer or a service contract? See what it says in plain language, with the exact words.",
    cta: { label: "Explain a contract", href: "/tools/explain-contract" },
  },
  {
    title: "Freelancers",
    text: "Client agreements cover payment terms, notice periods and who owns the work. See each one, quoted from the page.",
    cta: { label: "Explain a contract", href: "/tools/explain-contract" },
  },
  {
    title: "Teams and business",
    text: "Working with documents across a team? Tell us what you need and we will get back to you.",
    cta: { label: "For teams", href: "/business" },
  },
];

export function WorkYourWay() {
  return (
    <section className="band" aria-labelledby="ways-heading">
      <div className="band__inner">
        <SectionHeading id="ways-heading" eyebrow="Who it is for" title="Work your way" intro="For one document, or for a whole team." />
        <ul className="ways">
          {WAYS.map((w) => (
            <li key={w.title} className="way">
              <h3>{w.title}</h3>
              <p>{w.text}</p>
              <Link href={w.cta.href} className="way__link">
                {w.cta.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
