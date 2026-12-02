import Link from "next/link";
import { GET_STARTED, NAV_LINKS } from "@/lib/site";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";
import { SignInNote } from "./SignInNote";
import { ToolsMenu } from "./ToolsMenu";
import { Wordmark } from "./Wordmark";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="site-header__brand" aria-label="Unwafffle home">
          <Wordmark />
        </Link>
        <nav className="site-header__nav" aria-label="Main">
          <ToolsMenu />
          {NAV_LINKS.map((l) => (
            <NavLink key={l.href} href={l.href}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="site-header__actions">
          <SignInNote />
          <Link href={GET_STARTED.href} className="btn btn--primary btn--small">
            {GET_STARTED.label}
          </Link>
        </div>
        <MobileMenu />
      </div>
    </header>
  );
}
