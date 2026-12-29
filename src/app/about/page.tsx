import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "About",
  description: "What Unwafffle is and who makes it.",
  path: "/about",
});

export default function Page() {
  return (
    <main className="prose">
      <h1>About Unwafffle</h1>
      <p>Unwafffle is a set of tools for understanding documents. Each tool explains what a document says in plain language and shows the exact words it is based on.</p>
      <p>It is made by DarVista Tech Consultancy FZ-LLC and is for people anywhere.</p>
      <p>Unwafffle explains documents. It is not legal advice, and it does not tell you what to do.</p>
    </main>
  );
}
