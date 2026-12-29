import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Contact",
  description: "How to reach the Unwafffle team.",
  path: "/contact",
});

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
