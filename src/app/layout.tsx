import type { Metadata, Viewport } from "next";
import { inter, sourceSerif } from "./fonts";
import { FooterGate } from "@/components/shell/FooterGate";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/metadata";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://unwafffle.com"),
  ...pageMetadata({ description: SITE_DESCRIPTION, path: "/" }),
  title: { default: SITE_TITLE, template: "%s | Unwafffle" },
  // The canonical address belongs to a page, not to the layout that every page shares.
  alternates: undefined,
  applicationName: "Unwafffle",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body>
        <div className="site">
          <SiteHeader />
          <div className="site__body">{children}</div>
          <FooterGate>
            <SiteFooter />
          </FooterGate>
        </div>
      </body>
    </html>
  );
}
