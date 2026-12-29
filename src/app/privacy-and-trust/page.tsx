import { pageMetadata } from "@/lib/metadata";
import Link from "next/link";
import { CONTACT_EMAIL, EVAL_RESULTS_URL } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Privacy and trust",
  description: "What happens to your document, what is sent, what is stored, and how every point is checked.",
  path: "/privacy-and-trust",
});

export default function Page() {
  return (
    <main className="prose prose--long">
      <h1>Privacy and trust</h1>
      <p>This page says what Unwafffle does with your document, in plain words. It only describes what the software does today.</p>

      <h2>What happens on your device</h2>
      <p>
        When you choose a PDF, your browser reads it. Finding names, numbers and addresses, and letting you choose what to replace, all happen on your
        device. In <Link href="/tools/redact">Redact personal details</Link>, nothing is sent anywhere. You copy or download the redacted text.
      </p>

      <h2>What is sent</h2>
      <p>
        In <Link href="/tools/explain-contract">Explain a contract</Link>, you review the redactions first. Then only the redacted text, with its page
        numbers, is sent to our server, which passes it to an AI service to be analysed. If you ask a question, the question (also redacted) and the
        redacted clauses it needs are sent the same way. The original PDF and the details you replaced are not sent.
      </p>
      <p>
        The AI service is a third party (currently Groq). We have switched on Groq&apos;s zero data retention setting for our account. Groq describes it as:
        input and output data is not logged. We rely on that setting and on Groq&apos;s own terms, so we cannot promise more than they do. The redaction
        tool cannot find every name or address, so redact personal details before you analyse, and think twice before sending a document you would not
        want a service provider to see.
      </p>

      <h2>What Unwafffle stores</h2>
      <p>
        Not your document, its text or your questions. There are no accounts yet, and the text is cleared from the page when you leave it. This site does
        not load analytics or advertising scripts.
      </p>
      <p>
        The one thing we do keep is a small tally of numbers, so that no one can run up the AI bill. It holds how much AI use has been spent today and
        this month, and for each document you analyse a random ticket number with how many questions are left and how long the document was. A ticket
        is deleted after 12 hours. The tally holds no text, no address and nothing that says who you are.
      </p>

      <h2>How every point is checked</h2>
      <ul>
        <li>The AI has to quote your document word for word for every point it makes.</li>
        <li>We look for each quote in your text. If it is not there, the point is dropped before you see it.</li>
        <li>Page numbers come from our own reading of your document, not from the AI.</li>
        <li>Answers to your questions can use only the document, and each shows the quote it relies on. If the document does not say, the answer is &quot;not found&quot;.</li>
      </ul>

      <h2>Instructions hidden in a document</h2>
      <p>
        A document can contain text written to give orders to an AI. We look for common wording of that kind and remove it before analysis, and we fence the
        document off from our own instructions. This catches common wording, not every possible trick.
      </p>

      <h2>Limits you should know about</h2>
      <ul>
        <li>The redaction tool cannot find every name or address. Read the preview and add anything it missed.</li>
        <li>Only English text is analysed. Text in other languages is held back and never sent.</li>
        <li>Scanned documents are not supported. The PDF needs real text in it.</li>
        <li>Very long documents are not supported yet. If a document is over the limit, the tool says so.</li>
        <li>The explanations are written by an AI. The quotes are checked, but the summaries can still be loose.</li>
      </ul>

      <h2>What Unwafffle does not do</h2>
      <p>
        It explains what a document says. It is not legal advice, and it will not tell you whether to sign. If you ask for a verdict, it points you to
        the flagged clauses instead.
      </p>

      <h2>How well it works</h2>
      <p>
        We test on invented contracts with planted problems, and publish the results, including what it misses.{" "}
        <a href={EVAL_RESULTS_URL} rel="noopener noreferrer">
          See the test results on GitHub
        </a>
        .
      </p>

      <h2>Questions</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Please do not send documents by email.
      </p>
    </main>
  );
}
