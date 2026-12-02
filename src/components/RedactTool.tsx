"use client";

import { FileDrop } from "./FileDrop";
import { RedactionReview } from "./RedactionReview";
import { ToolBar } from "./ToolBar";
import { useDocumentReview } from "./useDocumentReview";

/**
 * Redact personal details, as a tool of its own. The PDF is read here, the person chooses what to
 * replace, and the result is copied or downloaded as plain text. It makes no network requests.
 */
export function RedactTool() {
  const doc = useDocumentReview();
  const review = doc.state.kind === "review" ? doc.state.review : null;

  return (
    <div className="app">
      <ToolBar title="Redact personal details" file={review ? `Review: ${review.name}` : undefined} note="Works on your device. Nothing is sent.">
        {review && (
          <button type="button" className="btn btn--quiet" onClick={doc.reset}>
            Start over
          </button>
        )}
      </ToolBar>

      {review ? (
        <RedactionReview
          mode="standalone"
          name={review.name}
          pages={review.pages}
          suggestions={review.suggestions}
          selected={review.selected}
          error={null}
          onChange={doc.setChoices}
          onCancel={doc.reset}
        />
      ) : (
        <main className="landing">
          <div className="landing__copy">
            <h1 className="landing__title">Remove personal details from a document</h1>
            <p className="landing__lede">
              Choose a PDF and see what looks personal: emails, phone numbers, bank and ID numbers, dates of birth, addresses and the
              people and companies named. Pick what to replace, then copy or download the redacted text.
            </p>

            {doc.state.kind === "reading" ? (
              <div className="working" role="status" aria-live="polite">
                <p className="working__title">Reading {doc.state.what} on your device</p>
                <p className="working__hint">Nothing is uploaded. This page makes no requests with your document.</p>
                <div className="working__bar" aria-hidden="true" />
              </div>
            ) : (
              <>
                {doc.state.kind === "idle" && doc.state.error && (
                  <div className="alert" role="alert">
                    <p>{doc.state.error}</p>
                  </div>
                )}
                <div className="actions">
                  <button type="button" className="btn btn--secondary" onClick={() => void doc.readExample("/samples/redaction-example.pdf", "redaction-example.pdf")}>
                    Try it on an example
                  </button>
                </div>
                <FileDrop onFile={(f) => void doc.readFile(f)} note="Scanned documents are not supported yet." />
                <p className="warning">
                  <strong>Your document never leaves your device.</strong> The tool cannot find every name or address, so read the preview
                  and add anything it missed. The output is plain text, not a PDF.
                </p>
              </>
            )}
          </div>

          <aside className="landing__sheet" aria-label="What the output looks like">
            <div className="sheet sheet--demo">
              <p className="sheet__page">Before and after</p>
              <div className="clause clause--demo">
                <p className="clause__text">
                  This agreement is between <span className="redacted">[COMPANY_1]</span> and <span className="redacted">[PERSON_1]</span>.
                  Questions go to <span className="redacted">[EMAIL_1]</span>.
                </p>
              </div>
            </div>
            <p className="landing__caption">Each detail becomes a label. The same detail always gets the same label.</p>
          </aside>
        </main>
      )}
    </div>
  );
}
