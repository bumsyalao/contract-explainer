"use client";

import { useId, useMemo, useState } from "react";
import type { Page } from "@/lib/pdf/pages";
import { containsForeignScript, scriptsIn } from "@/lib/safety/foreign-text";
import { addCustomTerm, applyRedactions, segmentPage, type Redacted } from "@/lib/redact/redact";
import { downloadName, toPlainText } from "@/lib/redact/export";
import { KIND_LABELS, type Kind, type Suggestion } from "@/lib/redact/types";

type Props = {
  /**
   * "analyse": the redacted text is sent on for analysis (Explain a contract).
   * "standalone": the redacted text is only copied or downloaded. Nothing is sent anywhere.
   */
  mode: "analyse" | "standalone";
  name: string;
  pages: Page[];
  suggestions: Suggestion[];
  selected: ReadonlySet<string>;
  liveEnabled?: boolean;
  /** Shown when a previous attempt to analyse failed, so the work here is never lost. */
  error: string | null;
  onChange: (next: { suggestions: Suggestion[]; selected: Set<string> }) => void;
  onAnalyse?: (redacted: Redacted) => void;
  /** The human check, shown above the actions, when the service asks for one. */
  humanCheck?: React.ReactNode;
  /** Stops the analyse button until the human check is done. */
  analyseBlocked?: boolean;
  onCancel: () => void;
};

const KIND_ORDER: Kind[] = ["PERSON", "COMPANY", "ADDRESS", "POSTCODE", "EMAIL", "PHONE", "URL", "IBAN", "CARD", "ACCOUNT", "ID", "DOB", "OTHER"];
const ADDABLE: Kind[] = ["PERSON", "COMPANY", "ADDRESS", "EMAIL", "PHONE", "ID", "OTHER"];

function download(pages: Page[], name: string) {
  const url = URL.createObjectURL(new Blob([toPlainText(pages)], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = downloadName(name);
  a.click();
  URL.revokeObjectURL(url);
}

export function RedactionReview({ mode, name, pages, suggestions, selected, liveEnabled = true, error, onChange, onAnalyse, onCancel, humanCheck, analyseBlocked = false }: Props) {
  const standalone = mode === "standalone";
  const [view, setView] = useState<"sent" | "found">("sent");
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState<Kind>("PERSON");
  const [feedback, setFeedback] = useState("");
  const [copied, setCopied] = useState("");
  const termId = useId();
  const kindId = useId();

  const redacted = useMemo(() => applyRedactions(pages, suggestions, selected), [pages, suggestions, selected]);

  // Text in another language is always held back and cannot be unticked, so it is explained here
  // and kept out of the list of details the person can choose.
  const heldEntry = suggestions.find((s) => s.kind === "FOREIGN");
  const heldLanguages = useMemo(() => {
    if (!heldEntry) return [];
    const text = heldEntry.occurrences.map((o) => pages[o.page - 1]?.text.slice(o.start, o.end) ?? "").join(" ");
    return scriptsIn(text);
  }, [heldEntry, pages]);
  const keepHeld = (ids: Set<string>) => (heldEntry ? new Set(ids).add(heldEntry.id) : ids);
  const choosable = suggestions.filter((s) => s.kind !== "FOREIGN");
  const groups = KIND_ORDER.map((k) => ({ kind: k, items: choosable.filter((s) => s.kind === k) })).filter((g) => g.items.length > 0);

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({ suggestions, selected: keepHeld(next) });
  }

  function addOwn(e: React.FormEvent) {
    e.preventDefault();
    if (containsForeignScript(term)) {
      setFeedback(standalone ? "Text in other languages is already replaced, so there is nothing to add." : "Text in other languages is already held back and never sent, so there is nothing to add.");
      return;
    }
    const found = addCustomTerm(pages, term, kind, suggestions);
    if (!found) {
      setFeedback(term.trim().length < 2 ? "Type at least two characters." : "That text is not in the document.");
      return;
    }
    const exists = suggestions.some((s) => s.id === found.id);
    const nextSuggestions = exists ? suggestions.map((s) => (s.id === found.id ? found : s)) : [...suggestions, found];
    onChange({ suggestions: nextSuggestions, selected: keepHeld(new Set(selected).add(found.id)) });
    setFeedback(`Added. Found in ${found.occurrences.length} ${found.occurrences.length === 1 ? "place" : "places"}.`);
    setTerm("");
  }

  const places = redacted.replaced;
  const details = redacted.labels.length;
  const heldPassages = redacted.held;

  return (
    <main className="workspace">
      <section className="pane pane--findings" aria-label="What to redact">
        <div className="findings review">
          <h2 className="summary__title">{standalone ? "Check what will be redacted" : "Check what will be sent"}</h2>
          <p className="summary__text">
            {standalone
              ? "This page runs on your device. Your PDF and its text stay here, and nothing you do on this page is sent anywhere."
              : "This page runs on your device. Your PDF and its original text stay here. Only the redacted text is sent for analysis."}
          </p>

          <p className="notice">
            <strong>This tool cannot find every detail.</strong> It looks for emails, phone numbers, bank and card numbers, ID numbers, dates
            of birth, postcodes, street addresses, and the people and companies the contract names. It cannot know any other name or address.
            Read the preview and add anything else below.
          </p>

          {heldEntry && (
            <p className="notice notice--held" role="note">
              {standalone ? (
                <>
                  <strong>Text in other languages is replaced.</strong> {heldPassages} {heldPassages === 1 ? "passage" : "passages"} in{" "}
                  {heldLanguages.length > 0 ? heldLanguages.join(" and ") : "another language"} {heldPassages === 1 ? "is" : "are"} replaced with a
                  placeholder in the redacted text, and the preview shows where. This tool cannot find or redact names in other languages, so
                  it takes the whole passage out.
                </>
              ) : (
                <>
                  <strong>Only the English text is analysed.</strong> {heldPassages} {heldPassages === 1 ? "passage" : "passages"} in{" "}
                  {heldLanguages.length > 0 ? heldLanguages.join(" and ") : "another language"} {heldPassages === 1 ? "is" : "are"} not sent at all,
                  and the preview shows where. Translations add nothing to the analysis, and this tool cannot find or redact names in
                  other languages, so holding them back is the safe choice. If the contract says another language version prevails, this
                  analysis may not match what governs it.
                </>
              )}
            </p>
          )}

          {error && (
            <div className="alert" role="alert">
              <p>{error}</p>
              <p>Your choices are kept. You can try again.</p>
            </div>
          )}

          <p className="review__count" aria-live="polite">
            {places === 0
              ? heldPassages > 0
                ? standalone
                  ? "No personal details will be replaced. The English text stays exactly as it is."
                  : "No personal details will be replaced. The AI would see the English text exactly as it is."
                : standalone
                  ? "Nothing will be replaced. The text stays exactly as it is."
                  : "Nothing will be replaced. The AI would see the document exactly as it is."
              : `${places} ${places === 1 ? "place" : "places"} will be replaced (${details} different ${details === 1 ? "detail" : "details"}).`}
          </p>

          {choosable.length === 0 && <p className="empty">Nothing was found automatically. That does not mean the document has nothing sensitive.</p>}

          {choosable.length > 0 && (
            <p className="review__bulk">
              <button type="button" className="btn btn--quiet" onClick={() => onChange({ suggestions, selected: new Set(suggestions.map((s) => s.id)) })}>
                Select all
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => onChange({ suggestions, selected: keepHeld(new Set()) })}>
                Select none
              </button>
            </p>
          )}

          {groups.map((g) => (
            <fieldset key={g.kind} className="review__group">
              <legend className="review__legend">
                {KIND_LABELS[g.kind]} ({g.items.length})
              </legend>
              <ul className="review__list">
                {g.items.map((s) => {
                  const id = `${termId}-${s.id}`;
                  return (
                    <li key={s.id} className="review__item">
                      <input id={id} type="checkbox" className="review__check" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                      <label htmlFor={id} className="review__label">
                        <span className="review__value">{s.value}</span>
                        <span className="review__meta">
                          {s.occurrences.length} {s.occurrences.length === 1 ? "place" : "places"}. {s.reason}
                          {s.confidence === "medium" ? ". Check this one" : ""}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}

          <form className="review__add" onSubmit={addOwn}>
            <h3 className="review__addtitle">Add something yourself</h3>
            <p className="ask__hint">Type a name, address or number exactly as it appears. Every place it occurs is replaced, even across line breaks.</p>
            <div className="review__addrow">
              <label className="sr-only" htmlFor={termId}>
                Text to redact
              </label>
              <input id={termId} className="ask__input" type="text" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="For example: Jordan Example" autoComplete="off" />
              <label className="sr-only" htmlFor={kindId}>
                What it is
              </label>
              <select id={kindId} className="review__select" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                {ADDABLE.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn--secondary" disabled={term.trim().length < 2}>
                Add
              </button>
            </div>
            <p className="review__feedback" aria-live="polite">
              {feedback}
            </p>
          </form>

          {!standalone && humanCheck}

          <div className="review__actions">
            {standalone ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(toPlainText(redacted.pages));
                    setCopied("Copied the redacted text.");
                  } catch {
                    setCopied("Could not copy. Use Download instead.");
                  }
                }}
              >
                Copy redacted text
              </button>
            ) : (
              <button type="button" className="btn btn--primary" disabled={!liveEnabled || analyseBlocked} onClick={() => onAnalyse?.(redacted)}>
                Analyse redacted text
              </button>
            )}
            <button type="button" className="btn btn--secondary" onClick={() => download(redacted.pages, name)}>
              Download redacted text
            </button>
            <button type="button" className="btn btn--quiet" onClick={onCancel}>
              Choose a different file
            </button>
          </div>
          {standalone && (
            <p className="review__feedback" aria-live="polite">
              {copied}
            </p>
          )}
          {!standalone && !liveEnabled && (
            <p className="review__feedback">
              Live AI analysis is switched off on this demo, so you can redact and download the text here but not analyse it. Nothing was uploaded.
            </p>
          )}
        </div>
      </section>

      <section className="pane pane--document" aria-label="Preview">
        <div className="doc">
          <div className="review__views" role="group" aria-label="Preview">
            <button type="button" className="tab" aria-pressed={view === "sent"} onClick={() => setView("sent")}>
              {standalone ? "Redacted text" : "What will be sent"}
            </button>
            <button type="button" className="tab" aria-pressed={view === "found"} onClick={() => setView("found")}>
              What was found
            </button>
          </div>
          {view === "found" && (
            <p className="review__key">
              <span className="found">Solid underline</span>: will be replaced. <span className="kept">Dashed underline</span>: stays as it is.
            </p>
          )}
          {pages.map((page) => (
            <article key={page.page} className="sheet" aria-label={`Page ${page.page}`}>
              <p className="sheet__page">Page {page.page}</p>
              <div className="review__text">
                {segmentPage(page, suggestions, selected).map((seg, i) => {
                  if (!seg.suggestionId) return <span key={i}>{seg.text}</span>;
                  if (seg.held) {
                    return view === "sent" ? (
                      <span key={i} className="held">
                        {seg.label}
                      </span>
                    ) : (
                      <span key={i} className="held held--found" title={standalone ? "Another language, so it is replaced" : "Another language, so it is not sent"}>
                        {seg.text}
                      </span>
                    );
                  }
                  if (view === "sent") {
                    return seg.selected ? (
                      <span key={i} className="redacted">
                        {seg.label}
                      </span>
                    ) : (
                      <span key={i} className="kept" title="Found, but not redacted">
                        {seg.text}
                      </span>
                    );
                  }
                  return (
                    <span key={i} className={seg.selected ? "found" : "kept"} title={seg.selected ? `Will become ${seg.label}` : "Found, but not redacted"}>
                      {seg.text}
                    </span>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
