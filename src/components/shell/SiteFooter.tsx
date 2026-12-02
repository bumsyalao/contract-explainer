import Link from "next/link";
import { liveTools } from "@/lib/tools/registry";
import { Wordmark } from "./Wordmark";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__about">
          <Wordmark />
          <p>Unwafffle explains documents in plain language. It is not legal advice.</p>
        </div>
        <nav aria-label="Tools" className="site-footer__col">
          <h2>Tools</h2>
          <ul>
            {liveTools().map((t) => (
              <li key={t.id}>
                <Link href={t.href}>{t.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company" className="site-footer__col">
          <h2>Company</h2>
          <ul>
            <li>
              <Link href="/about">About</Link>
            </li>
            <li>
              <Link href="/contact">Contact</Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="site-footer__legal">Unwafffle is a product of DarVista Tech Consultancy FZ-LLC. All rights reserved.</p>
    </footer>
  );
}
