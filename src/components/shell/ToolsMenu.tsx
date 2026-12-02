"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CATEGORIES, TOOLS } from "@/lib/tools/registry";
import { ToolIcon } from "../ToolIcon";

/** The "Tools" menu in the header, grouped by category from the registry. */
export function ToolsMenu() {
  // The page the menu was opened on. Going to another page closes it, with no effect needed.
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean | ((o: boolean) => boolean)) => {
    const next = typeof value === "function" ? value(open) : value;
    setOpenOn(next ? pathname : null);
  };
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  // Close on Escape or a click outside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = CATEGORIES.map((c) => ({ ...c, tools: TOOLS.filter((t) => t.category === c.id) })).filter((g) => g.tools.length > 0);

  return (
    <div className="menu" ref={root}>
      <button type="button" className="menu__button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        Tools
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M2 4.5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="menu__panel" id={id}>
          {groups.map((g) => (
            <section key={g.id} className="menu__group" aria-labelledby={`${id}-${g.id}`}>
              <h2 className="menu__heading" id={`${id}-${g.id}`}>
                {g.name}
              </h2>
              <ul>
                {g.tools.map((t) => (
                  <li key={t.id}>
                    {t.status === "live" ? (
                      <Link href={t.href} className="menu__item">
                        <ToolIcon id={t.icon} size={20} />
                        <span>{t.name}</span>
                        {t.badge && <span className="badge">{t.badge}</span>}
                      </Link>
                    ) : (
                      <span className="menu__item menu__item--soon">
                        <ToolIcon id={t.icon} size={20} />
                        <span>{t.name}</span>
                        <span className="badge badge--soon">Coming soon</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
