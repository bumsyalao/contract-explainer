import Link from "next/link";
import { CreditBadge } from "@/components/billing/CreditBadge";
import { paymentsEnabled } from "@/lib/billing/config";
import { GET_STARTED, NAV_LINKS } from "@/lib/site";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";
import { SignInNote } from "./SignInNote";
import { ToolsMenu } from "./ToolsMenu";
import { Wordmark } from "./Wordmark";

export function SiteHeader() {
  // The credit balance shows only when payments are on. While they are off, the header is as before.
  const showCredits = paymentsEnabled();
  return (
    <header className="site-header">
      <div className="site-header__inner">
        {/* prefetch is off so other pages never fetch the home page, whose heading font would come with it */}
        <Link href="/" prefetch={false} className="site-header__brand" aria-label="Unwafffle home">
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
          {showCredits && <CreditBadge />}
          <SignInNote />
          <Link href={GET_STARTED.href} className="btn btn--primary btn--small">
            {GET_STARTED.label}
          </Link>
        </div>
        <MobileMenu showCredits={showCredits} />
      </div>
    </header>
  );
}
