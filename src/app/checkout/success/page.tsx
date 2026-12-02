import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Thank you", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="prose">
      <h1>Thank you</h1>
      <p>If you have just paid, your credits can take a minute to appear.</p>
      <p>
        <Link className="btn btn--primary" href="/tools/explain-contract">
          Explain a contract
        </Link>
      </p>
    </main>
  );
}
