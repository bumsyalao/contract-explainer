"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CATEGORIES, filterTools, type CategoryFilter } from "@/lib/tools/registry";
import { ToolIcon } from "./ToolIcon";

const FILTERS: { id: CategoryFilter; name: string }[] = [{ id: "all", name: "All" }, ...CATEGORIES.map((c) => ({ id: c.id as CategoryFilter, name: c.name }))];

/** Category filter buttons and the grid of tool cards. Filtering happens here, with no request. */
export function ToolBrowser() {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const statusId = useId();
  const tools = filterTools(filter);

  return (
    <div>
      <div className="filters" role="group" aria-label="Filter tools by category">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className="filter" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.name}
          </button>
        ))}
      </div>
      <p className="sr-only" id={statusId} role="status" aria-live="polite">
        Showing {tools.length} {tools.length === 1 ? "tool" : "tools"}
        {filter === "all" ? "" : ` in ${FILTERS.find((f) => f.id === filter)?.name}`}.
      </p>
      <ul className="grid" aria-describedby={statusId}>
        {tools.map((t) => (
          <li key={t.id} className={`card${t.status === "live" ? "" : " card--soon"}`}>
            <div className="card__top">
              <span className="card__icon">
                <ToolIcon id={t.icon} />
              </span>
              <span className="card__badges">
                {t.badge && <span className="badge">{t.badge}</span>}
                {t.status !== "live" && <span className="badge badge--soon">Coming soon</span>}
              </span>
            </div>
            <h3 className="card__name">
              {t.status === "live" ? (
                <Link href={t.href} className="card__link">
                  {t.name}
                </Link>
              ) : (
                t.name
              )}
            </h3>
            <p className="card__text">{t.shortDescription}</p>
            {t.status !== "live" && t.willDo && <p className="card__more">{t.willDo}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
