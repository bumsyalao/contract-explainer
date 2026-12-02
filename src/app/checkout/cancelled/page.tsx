import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Checkout cancelled", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="prose">
      <h1>Checkout cancelled</h1>
      <p>No payment was taken. You can pick a plan again whenever you like.</p>
      <p>
        <Link className="btn btn--secondary" href="/pricing">
          Back to plans
        </Link>
      </p>
    </main>
  );
}
