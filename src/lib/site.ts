/**
 * Facts about the site and the links that appear in the header, footer and home page.
 * Keeping the links as data lets a test check that none of them points to a page that does not exist.
 */

export const COMPANY = "DarVista Tech Consultancy FZ-LLC";
export const COMPANY_URL = "https://darvistatech.com";
/** The year in the footer. Set by hand, so it never changes by itself on a page that was built earlier. */
export const COPYRIGHT_YEAR = 2026;
export const CONTACT_EMAIL = "support@unwafffle.com";
/** Where the code and the eval results are published. */
export const REPO_URL = "https://github.com/bumsyalao/contract-explainer";
export const EVAL_RESULTS_URL = `${REPO_URL}/blob/main/evals/results/RESULTS.md`;
export const DISCLAIMER = "Unwafffle explains documents in plain language. It is not legal advice.";

export type SiteLink = { label: string; href: string };

/** The links in the main navigation, after the Tools menu. */
export const NAV_LINKS: SiteLink[] = [
  { label: "Pricing", href: "/pricing" },
  { label: "Business", href: "/business" },
];

/** The primary button in the header. Accounts do not exist yet, so it goes to the plans. */
export const GET_STARTED: SiteLink = { label: "Get started", href: "/pricing" };

export const FOOTER_COLUMNS: { title: string; links: SiteLink[]; tools?: boolean }[] = [
  { title: "Product", tools: true, links: [{ label: "Pricing", href: "/pricing" }] },
  { title: "Business", links: [{ label: "For teams", href: "/business" }] },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy and trust", href: "/privacy-and-trust" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/legal/terms" },
      { label: "Privacy", href: "/legal/privacy" },
      { label: "Disclaimer", href: "/legal/disclaimer" },
    ],
  },
];

/** The tool pages are full-screen workspaces, so they have no footer. Every other page does. */
export function showsFooter(pathname: string): boolean {
  return !/^\/tools(\/|$)/.test(pathname);
}
