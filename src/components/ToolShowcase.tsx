import Link from "next/link";
import { comingSoonTools, liveTools, type Tool } from "@/lib/tools/registry";
import { ToolIcon } from "./ToolIcon";

/**
 * The tools on the home page: the live ones as large cards, then a quiet list of what is coming next.
 * The split comes from each tool's status in the registry, so a tool moves up by itself when it goes live.
 */
export function ToolShowcase({ live = liveTools(), soon = comingSoonTools() }: { live?: Tool[]; soon?: Tool[] }) {
  return (
    <div>
      <ul className="grid">
        {live.map((t) => (
          <li key={t.id} className="card">
            <div className="card__top">
              <span className="card__icon">
                <ToolIcon id={t.icon} size={32} />
              </span>
              {t.badge && <span className="badge">{t.badge}</span>}
            </div>
            <h3 className="card__name">
              <Link href={t.href} className="card__link">
                {t.name}
              </Link>
            </h3>
            <p className="card__text">{t.shortDescription}</p>
            {/* The whole card is already the link, so this is only a visual cue. */}
            <span className="card__open" aria-hidden="true">
              Open the tool
            </span>
          </li>
        ))}
      </ul>
      {soon.length > 0 && (
        <section className="next" aria-labelledby="coming-next">
          <h3 className="next__title" id="coming-next">
            Coming next
          </h3>
          <ul className="next__list">
            {soon.map((t) => (
              <li key={t.id} className="next__item">
                <p className="next__name">{t.name}</p>
                <p className="next__text">{t.shortDescription}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
