import type { Metadata, Viewport } from "next";
import { inter, sourceSerif } from "./fonts";
import { FooterGate } from "@/components/shell/FooterGate";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import "./globals.css";

const TITLE = "Unwafffle: understand what you sign";
const DESCRIPTION =
  "Tools that explain documents in plain language. Every point is quoted from your document and checked against its exact words. Explains and flags. Not legal advice.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://unwafffle.com"),
  title: { default: TITLE, template: "%s | Unwafffle" },
  description: DESCRIPTION,
  applicationName: "Unwafffle",
  openGraph: { siteName: "Unwafffle", type: "website", title: TITLE, description: DESCRIPTION, locale: "en" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
