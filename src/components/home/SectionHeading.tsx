/**
 * How every section on the home page opens: a small label, a heading and a line of introduction, left aligned.
 * The hero is the one place that is centred.
 */
export function SectionHeading({ id, eyebrow, title, intro }: { id: string; eyebrow?: string; title: string; intro?: string }) {
  return (
    <div className="sechead">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="sechead__title" id={id}>
        {title}
      </h2>
      {intro && <p className="sechead__intro">{intro}</p>}
    </div>
  );
}
