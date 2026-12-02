import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Contact", description: "How to reach the Unwafffle team." };

export default function Page() {
  return (
    <main className="prose">
      <h1>Contact</h1>
      <p>
        Questions, feedback or a problem? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p>Please do not send contracts or other documents by email.</p>
    </main>
  );
}
