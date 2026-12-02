import Link from "next/link";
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
        </nav>
      </div>
    </header>
  );
}
