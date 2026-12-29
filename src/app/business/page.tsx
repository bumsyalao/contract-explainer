import { pageMetadata } from "@/lib/metadata";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "For teams and business",
  description: "Unwafffle for teams. Tell us what you need.",
  path: "/business",
});

export default function Page() {
  return (
    <main className="prose">
      <h1>Unwafffle for teams</h1>
      <p>Working with documents across a team? We are looking at team seats, shared credits, invoicing and help getting started.</p>
      <p>Tell us what you need and how many people would use it, and we will get back to you.</p>
      <p>
        <a className="btn btn--primary" href={`mailto:${CONTACT_EMAIL}?subject=Unwafffle%20for%20teams`}>
          Email {CONTACT_EMAIL}
        </a>
      </p>
      <p>Please do not send contracts or other documents by email.</p>
    </main>
  );
}
