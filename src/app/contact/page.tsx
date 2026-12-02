import type { Metadata } from "next";

export const metadata: Metadata = { title: "Contact", description: "How to reach the Unwafffle team." };

export default function Page() {
  return (
    <main className="prose">
      <h1>Contact</h1>
      <p>
        Questions, feedback or a problem? Email <a href="mailto:info@unwafffle.com">info@unwafffle.com</a>.
      </p>
      <p>Please do not send contracts or other documents by email.</p>
    </main>
  );
}
