"use client";

import type { AnalyzeResponse } from "@/lib/api/types";
import type { Selection } from "@/lib/ui/highlight";
import { TERM_CATEGORY_LABELS } from "@/lib/ui/labels";
import { groupTerms, type TermGroupId } from "@/lib/ui/summary";
import { JumpLink } from "./JumpLink";
import { useReveal } from "./reveal";

type Props = {
  terms: AnalyzeResponse["keyTerms"]["key_terms"];
  activeKey: string | null;
  onShow: (key: string, sel: Selection) => void;
  /** The id of a section's heading, which the summary bar scrolls to. */
  headingId: (group: TermGroupId) => string;
};

export function KeyTerms({ terms, activeKey, onShow, headingId }: Props) {
  const reveal = useReveal();
  if (terms.length === 0) {
    return <p className="empty">No key terms were found with a quote we could verify.</p>;
  }
  return groupTerms(terms).map((g) => (
    <section key={g.id} className="termgroup" aria-labelledby={headingId(g.id)}>
      {/* tabIndex lets the summary bar move keyboard focus here */}
      <h3 className="termgroup__title" id={headingId(g.id)} tabIndex={-1}>
        {g.title}
      </h3>
      <ul className="list">
        {g.terms.map((t, i) => {
          const key = `term:${g.id}:${t.clause_id}:${t.start}:${i}`;
          const show = () => onShow(key, { page: t.page, start: t.start, end: t.end });
          return (
            <li key={key} className="term" data-active={activeKey === key} onClick={show}>
              <p className="term__meta">{TERM_CATEGORY_LABELS[t.category]}</p>
              <p className="term__line">
                <span className="term__label">{reveal(t.label)}</span>
                <span className="term__value">{reveal(t.value)}</span>
              </p>
              <p className="term__where">
                <JumpLink clauseId={t.clause_id} page={t.page} onClick={show} />
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
