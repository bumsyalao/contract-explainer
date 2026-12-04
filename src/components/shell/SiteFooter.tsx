import Link from "next/link";
import { COMPANY, COMPANY_URL, COPYRIGHT_YEAR, DISCLAIMER, FOOTER_COLUMNS } from "@/lib/site";
import { liveTools } from "@/lib/tools/registry";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__about">
          <Wordmark />
          <p>{DISCLAIMER}</p>
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title} className="site-footer__col">
            <h2>{col.title}</h2>
            <ul>
              {col.tools &&
                liveTools().map((t) => (
                  <li key={t.id}>
                    <Link href={t.href}>{t.name}</Link>
                  </li>
                ))}
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="site-footer__legal">
        &copy; {COPYRIGHT_YEAR} Unwafffle, a product of <a href={COMPANY_URL}>{COMPANY}</a>. All rights reserved.
      </p>
    </footer>
  );
}
