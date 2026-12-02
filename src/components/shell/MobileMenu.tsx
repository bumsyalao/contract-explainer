"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { GET_STARTED, NAV_LINKS } from "@/lib/site";
import { TOOLS } from "@/lib/tools/registry";
import { CreditBadge } from "../billing/CreditBadge";

/** The whole navigation as one panel, for narrow screens. */
export function MobileMenu({ showCredits = false }: { showCredits?: boolean }) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpenOn(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onDown = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const live = TOOLS.filter((t) => t.status === "live");
  const soon = TOOLS.filter((t) => t.status !== "live");

  return (
    <div className="mobile-menu" ref={root}>
      <button type="button" className="nav-link nav-link--button" aria-expanded={open} aria-controls={id} onClick={() => setOpenOn(open ? null : pathname)}>
        Menu
      </button>
      {open && (
        <nav className="mobile-menu__panel" id={id} aria-label="Menu">
          {showCredits && <CreditBadge />}
          <h2 className="menu__heading">Tools</h2>
          <ul>
            {live.map((t) => (
              <li key={t.id}>
                <Link href={t.href} className="menu__item">
                  {t.name}
                  {t.badge && <span className="badge">{t.badge}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mobile-menu__soon">
            Coming soon: {soon.map((t) => t.name).join(", ")}.
          </p>
          <hr className="mobile-menu__rule" />
          <ul>
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="menu__item">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mobile-menu__soon">Accounts are coming soon, so there is no sign in yet.</p>
          <Link href={GET_STARTED.href} className="btn btn--primary mobile-menu__cta">
            {GET_STARTED.label}
          </Link>
        </nav>
      )}
    </div>
  );
}
