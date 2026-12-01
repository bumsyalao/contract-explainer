import Link from "next/link";
import { TOOLS } from "@/lib/tools/registry";
import { ToolIcon } from "./ToolIcon";

/** The grid of tool cards. Live tools come first. A live card is one link. A coming-soon card is not a link. */
export function ToolGrid() {
  const ordered = [...TOOLS.filter((t) => t.status === "live"), ...TOOLS.filter((t) => t.status !== "live")];
  return (
    <ul className="grid">
      {ordered.map((t) => (
        <li key={t.id} className={`card${t.status === "live" ? "" : " card--soon"}`}>
          <span className="card__icon">
            <ToolIcon id={t.icon} />
          </span>
          <h3 className="card__name">
            {t.status === "live" ? (
              <Link href={t.href} className="card__link">
                {t.name}
              </Link>
            ) : (
              t.name
            )}
            {t.badge && <span className="badge">{t.badge}</span>}
            {t.status !== "live" && <span className="badge badge--soon">Coming soon</span>}
          </h3>
          <p className="card__text">{t.shortDescription}</p>
          {t.status !== "live" && t.willDo && <p className="card__more">{t.willDo}</p>}
        </li>
      ))}
    </ul>
  );
}
