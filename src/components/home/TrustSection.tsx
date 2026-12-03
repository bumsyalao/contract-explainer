import type { ReactNode } from "react";
import Link from "next/link";
import { EVAL_RESULTS_URL } from "@/lib/site";
import { SectionHeading } from "./SectionHeading";

/**
 * Every line here describes something the code does today. The page /privacy-and-trust says the same
 * things in more detail, including what is sent to an AI service.
 */
const POINTS: { title: string; text: ReactNode }[] = [
  { title: "Read on your device", text: "Your PDF is opened in your browser. The file and its original text stay on your device." },
  { title: "You choose what to redact", text: "Before anything is sent, you see what looks personal and choose what to replace. The tool cannot find everything, so you check it." },
  { title: "Your text is not saved", text: "Unwafffle does not save your documents or your questions, and it has no accounts yet." },
  {
    title: "Checked against your words",
    text: (
      <>
        Every point quotes your document <span className="marker-fill">word for word</span>. If a quote cannot be found in the text, the point is dropped.
      </>
    ),
  },
];

export function TrustSection() {
  return (
    <section className="band band--trust" aria-labelledby="trust-heading">
      <div className="band__inner">
        <SectionHeading id="trust-heading" eyebrow="Privacy" title="How your document is handled" />
        <ul className="trust">
          {POINTS.map((p) => (
            <li key={p.title} className="trust__point">
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
        <p className="trust__note">
          To explain a contract, the redacted text is sent to an AI service to be analysed, with its zero data retention setting switched on. The redaction tool on its own sends nothing.
        </p>
        <p className="trust__links">
          <Link href="/privacy-and-trust">Read how it works</Link>
          <a href={EVAL_RESULTS_URL} rel="noopener noreferrer">
            See the test results on GitHub
          </a>
        </p>
      </div>
    </section>
  );
}
