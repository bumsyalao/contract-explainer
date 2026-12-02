import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Pricing", description: "Plans for Unwafffle. Payments open soon." };

export default function Page() {
  return (
    <main className="prose">
      <h1>Plans</h1>
      <p>Payments open soon. The plans and prices will be listed here.</p>
      <p>
        The free tools work now: <Link href="/tools/explain-contract">Explain a contract</Link> and <Link href="/tools/redact">Redact personal details</Link>.
      </p>
    </main>
  );
}
