"use client";

import { useLayoutEffect, useState } from "react";
import type { AnalyzeResponse, SampleResponse } from "@/lib/api/types";
import type { LabelEntry, Redacted } from "@/lib/redact/redact";
import { analyzeText, ApiClientError, loadSample } from "@/lib/ui/client";
import { isOutOfCredits } from "@/lib/billing/paywall";
import { useCredits } from "./billing/useCredits";
import { ContractIntro } from "./ContractIntro";
import { TurnstileWidget } from "./TurnstileWidget";
import { RedactionReview } from "./RedactionReview";
import { ToolBar } from "./ToolBar";
import { useDocumentReview } from "./useDocumentReview";
import { Workspace } from "./Workspace";

type Result =
  | { kind: "none"; error: { message: string; rateLimited: boolean } | null; reviewError: string | null }
  | { kind: "analysing"; what: string }
  | {
      kind: "ready";
      data: AnalyzeResponse;
      name: string;
      /** Saved answers for the sample, so suggested questions need no live call. */
      saved: SampleResponse["qa"] | null;
      /** What was redacted before analysis. The originals stay in this browser. */
      redaction: { labels: LabelEntry[]; replaced: number; held: number } | null;
    };

const NONE: Result = { kind: "none", error: null, reviewError: null };

/** Explain a contract: read on this device, redact, analyse the redacted text, ask questions. */
/** What the service asks of a person before it starts an analysis. */
export type HumanCheck = { required: boolean; siteKey: string | null };

export function ContractTool({
  liveEnabled,
  paymentsEnabled = false,
  humanCheck = { required: false, siteKey: null },
}: {
  liveEnabled: boolean;
  paymentsEnabled?: boolean;
  humanCheck?: HumanCheck;
}) {
  const doc = useDocumentReview();
  const credits = useCredits(paymentsEnabled);
  // A token from the human check is good for one analysis. A new widget (new key) gives the next one.
  const [humanToken, setHumanToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);
  const checkBroken = humanCheck.required && !humanCheck.siteKey;
  const [result, setResult] = useState<Result>(NONE);

  // Leaving the page clears the result too (see useDocumentReview), so nothing lingers in hidden pages.
  useLayoutEffect(() => {
    return () => setResult(NONE);
  }, []);

  /** Send only the redacted text. On failure, go back to the review screen with the choices intact. */
  async function onAnalyse(redacted: Redacted) {
    if (doc.state.kind !== "review") return;
    const id = doc.begin();
    const name = doc.state.review.name;
    setResult({ kind: "analysing", what: name });
    const spent = humanToken;
    // The token is single use, so ask for a fresh one whatever happens.
    setHumanToken(null);
    setWidgetKey((k) => k + 1);
    try {
      const data = await analyzeText(redacted.pages, spent);
      if (!doc.isCurrent(id)) return;
      // The original text is no longer needed. Only the label map is kept, for optional reading.
      doc.reset();
      setResult({ kind: "ready", data, name, saved: null, redaction: { labels: redacted.labels, replaced: redacted.replaced, held: redacted.held } });
    } catch (err) {
      if (!doc.isCurrent(id)) return;
      setResult({ kind: "none", error: null, reviewError: err instanceof ApiClientError ? err.message : "Something went wrong. Please try again." });
    }
  }

  async function onSample() {
    doc.reset();
    const next = doc.begin();
    setResult({ kind: "analysing", what: "the sample contract" });
    try {
      const sample = await loadSample();
      if (doc.isCurrent(next)) {
        setResult({ kind: "ready", data: sample.analysis, name: "Sample contract", saved: sample.qa, redaction: null });
      }
    } catch (err) {
      if (!doc.isCurrent(next)) return;
      const rateLimited = err instanceof ApiClientError && err.code === "RATE_LIMITED";
      setResult({ kind: "none", error: { message: err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.", rateLimited }, reviewError: null });
    }
  }

  function onFile(file: File) {
    setResult(NONE);
    void doc.readFile(file);
  }

  function onExample() {
    setResult(NONE);
    void doc.readExample("/samples/redaction-example.pdf", "redaction-example.pdf");
  }

  function reset() {
    doc.reset();
    setResult(NONE);
  }

  const review = doc.state.kind === "review" ? doc.state.review : null;
  const idleError = doc.state.kind === "idle" ? doc.state.error : null;

  return (
    <div className="app">
      <ToolBar
        title="Explain a contract"
        file={result.kind === "ready" ? (result.saved ? "Sample contract (saved result)" : result.name) : review ? `Review: ${review.name}` : undefined}
        note="Explains and flags. Not legal advice."
      >
        {(result.kind === "ready" || review) && (
          <button type="button" className="btn btn--quiet" onClick={reset}>
            Start over
          </button>
        )}
      </ToolBar>

      {result.kind === "ready" ? (
        <Workspace key={result.name} data={result.data} saved={result.saved} liveEnabled={liveEnabled} redaction={result.redaction} />
      ) : review && result.kind !== "analysing" ? (
        <RedactionReview
          mode="analyse"
          name={review.name}
          pages={review.pages}
          suggestions={review.suggestions}
          selected={review.selected}
          liveEnabled={liveEnabled}
          error={result.kind === "none" ? (checkBroken ? "The human check is not set up correctly, so analysis is paused. Please try again later." : result.reviewError) : null}
          humanCheck={humanCheck.required && humanCheck.siteKey ? <TurnstileWidget key={widgetKey} siteKey={humanCheck.siteKey} onToken={setHumanToken} /> : undefined}
          analyseBlocked={checkBroken || (humanCheck.required && !humanToken)}
          onChange={doc.setChoices}
          onAnalyse={onAnalyse}
          onCancel={reset}
        />
      ) : (
        <ContractIntro
          liveEnabled={liveEnabled}
          loading={
            result.kind === "analysing"
              ? { what: result.what, stage: "analysing" }
              : doc.state.kind === "reading"
                ? { what: doc.state.what, stage: "reading" }
                : null
          }
          error={result.kind === "none" && result.error ? result.error : idleError ? { message: idleError, rateLimited: false } : null}
          onFile={onFile}
          onSample={onSample}
          onExample={onExample}
          outOfCredits={isOutOfCredits(paymentsEnabled, credits)}
        />
      )}
    </div>
  );
}
