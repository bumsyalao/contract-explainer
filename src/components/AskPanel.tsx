"use client";

import { useRef, useState, type FormEvent } from "react";
import type { AnalyzeResponse, AskResponse, SampleResponse } from "@/lib/api/types";
import { publicLimits, questionsLeft } from "@/lib/limits";
import { MAX_QUESTION_CHARS } from "@/lib/qa/limits";
import { redactQuestion, type LabelEntry } from "@/lib/redact/redact";
import { isOnlyForeign } from "@/lib/safety/foreign-text";
import { isVerdictQuestion, VERDICT_DECLINE_MESSAGE } from "@/lib/qa/verdict";
import { askQuestion, ApiClientError } from "@/lib/ui/client";
import type { Selection } from "@/lib/ui/highlight";
import { questionLabel } from "@/lib/ui/labels";
import { JumpLink } from "./JumpLink";
import { useReveal } from "./reveal";

type Item = {
  id: number;
  question: string;
  /** What was actually sent, when it differs from what was typed because details were redacted. */
  sentAs?: string | null;
  state:
    | { kind: "loading" }
    | { kind: "done"; result: AskResponse; saved: boolean }
    | { kind: "error"; message: string };
};

type Props = {
  data: AnalyzeResponse;
  saved: SampleResponse["qa"] | null;
  liveEnabled: boolean;
  /** What was redacted from the contract, so the same details are redacted from questions. */
  labels: LabelEntry[];
  activeKey: string | null;
  onShow: (key: string, sel: Selection) => void;
  onGoToRisks: () => void;
};

const GENERIC_SUGGESTIONS = [
  "How can I end this contract?",
  "What happens if a payment is late?",
  "Who owns the work I produce?",
];

export function AskPanel({ data, saved, liveEnabled, labels, activeKey, onShow, onGoToRisks }: Props) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const nextId = useRef(1);
  // A document analysed here comes with a ticket, and the server keeps the count, so what it says is what counts.
  // The saved sample has no ticket, so its few live questions are counted in this browser. Saved answers and declined
  // questions cost nothing, so they are not counted either way.
  const [used, setUsed] = useState(0);
  const [serverLeft, setServerLeft] = useState<number | null>(data.ticket?.questionsLeft ?? null);
  const maxQuestions = data.ticket?.total ?? publicLimits().maxQuestions;
  const left = serverLeft ?? questionsLeft(maxQuestions, used);
  const busy = items.some((i) => i.state.kind === "loading");
  const suggestions = saved ? saved.map((s) => s.question) : GENERIC_SUGGESTIONS;

  function patch(id: number, state: Item["state"]) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, state } : i)));
  }

  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;
    const id = nextId.current++;
    setText("");

    // Only English is analysed, so a question wholly in another language is not sent at all.
    if (isOnlyForeign(question)) {
      setItems((prev) => [
        { id, question: "(question not in English)", state: { kind: "error", message: "Please ask your question in English. Text in other languages is not sent." } },
        ...prev,
      ]);
      return;
    }

    // A request for a verdict on the whole contract is declined here at once, with no request.
    // The server declines it too, since it never trusts the browser.
    if (isVerdictQuestion(question)) {
      setItems((prev) => [
        { id, question, state: { kind: "done", result: { status: "declined", reason: "overall_verdict" }, saved: false } },
        ...prev,
      ]);
      return;
    }

    // The sample's suggested questions have saved answers, so they need no live call.
    const hit = saved?.find((s) => s.question === question);
    if (hit) {
      setItems((prev) => [{ id, question, state: { kind: "done", result: hit.result, saved: true } }, ...prev]);
      return;
    }

    // Each live question re-sends the whole document, so a document gets a few of them.
    if (left === 0) return;

    // A name redacted from the contract must not slip out in a question, so redact it the same way.
    const sent = redactQuestion(question, labels);
    setItems((prev) => [{ id, question, sentAs: sent.changed ? sent.text : null, state: { kind: "loading" } }, ...prev]);
    setUsed((n) => n + 1);
    try {
      const result = await askQuestion(sent.text, data.clauses, data.ticket?.id);
      if ("questionsLeft" in result && typeof result.questionsLeft === "number") setServerLeft(result.questionsLeft);
      patch(id, { kind: "done", result, saved: false });
    } catch (err) {
      // No answer came back, so the question does not use up one of the few. The server gives it back too.
      setUsed((n) => Math.max(0, n - 1));
      // The server says there are none left, or the ticket has run out of time.
      if (err instanceof ApiClientError && (err.code === "QUESTION_LIMIT" || err.code === "TICKET_INVALID")) setServerLeft(0);
      patch(id, {
        kind: "error",
        message: err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.",
      });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(text);
  }

  return (
    <div className="ask">
      {liveEnabled ? (
      <form className="ask__form" onSubmit={onSubmit}>
          <label className="ask__label" htmlFor="question">
            Ask about this contract
          </label>
          <p className="ask__hint">Answers come only from the document and quote the words they rely on.</p>
          <p className="ask__hint" data-testid="questions-left">
            {left === 0
              ? `You have used the ${maxQuestions} questions for this document. Analyse it again to ask more.`
              : `${left} of ${maxQuestions} questions left for this document.`}
          </p>
          <div className="ask__row">
            <input
              id="question"
              className="ask__input"
              type="text"
              value={text}
              maxLength={MAX_QUESTION_CHARS}
              placeholder="For example: Can I end this early?"
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              disabled={left === 0}
            />
            <button type="submit" className="btn btn--primary" disabled={busy || left === 0 || text.trim() === ""}>
              Ask
            </button>
          </div>
        </form>
      ) : (
        <div className="ask__form">
          <p className="ask__label">Ask about this contract</p>
          <p className="ask__hint">Custom questions are switched off on this demo. Pick one of the saved questions below.</p>
        </div>
      )}

      <div className="chips" aria-label="Suggested questions">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className="chip"
            disabled={busy || (left === 0 && !saved?.some((q) => q.question === s))}
            onClick={() => void ask(s)}
          >
            {questionLabel(s)}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {items.length === 0 && <p className="empty">Ask a question, or pick one above.</p>}
        <ul className="list">
          {items.map((item) => (
            <li key={item.id} className="answer">
              <h3 className="answer__q">{item.question}</h3>
              {item.sentAs && <p className="answer__note">Sent to the AI as: {item.sentAs}</p>}
              {item.state.kind === "loading" && <p className="answer__wait">Looking in the contract…</p>}
              {item.state.kind === "error" && <p className="answer__error">{item.state.message}</p>}
              {item.state.kind === "done" && (
                <Result
                  result={item.state.result}
                  saved={item.state.saved}
                  itemId={item.id}
                  activeKey={activeKey}
                  onShow={onShow}
                  onGoToRisks={onGoToRisks}
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Result({
  result,
  saved,
  itemId,
  activeKey,
  onShow,
  onGoToRisks,
}: {
  result: AskResponse;
  saved: boolean;
  itemId: number;
  activeKey: string | null;
  onShow: (key: string, sel: Selection) => void;
  onGoToRisks: () => void;
}) {
  const reveal = useReveal();
  if (result.status === "declined") {
    return (
      <>
        <p className="answer__text">{VERDICT_DECLINE_MESSAGE}</p>
        <p className="answer__actions">
          <button type="button" className="btn btn--quiet" onClick={onGoToRisks}>
            Open the Risks tab
          </button>
        </p>
      </>
    );
  }
  if (result.status === "not_found") {
    return (
      <>
        <p className="answer__none">The contract does not say.</p>
        {result.reason === "no_verified_citation" && (
          <p className="answer__note">
            The AI gave an answer, but it could not point to a quote in the contract, so it was left out.
          </p>
        )}
      </>
    );
  }
  return (
    <>
      <p className="answer__text">{reveal(result.answer)}</p>
      <ul className="cites">
        {result.citations.map((c, i) => {
          const key = `cite:${itemId}:${i}`;
          const show = () => onShow(key, { page: c.page, start: c.start, end: c.end });
          return (
            <li key={key} className="cite" data-active={activeKey === key}>
              <blockquote className="quote">{reveal(c.quote)}</blockquote>
              <JumpLink clauseId={c.clause_id} page={c.page} onClick={show} />
            </li>
          );
        })}
      </ul>
      {result.unverified_citations > 0 && (
        <p className="answer__note">
          {result.unverified_citations} other {result.unverified_citations === 1 ? "quote" : "quotes"} the AI gave could
          not be found in the contract and {result.unverified_citations === 1 ? "was" : "were"} left out.
        </p>
      )}
      {saved && <p className="answer__note">Saved answer from the sample, no live call.</p>}
    </>
  );
}
