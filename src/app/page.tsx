import Link from "next/link";
import { HomeDemo } from "@/components/home/HomeDemo";
import { PremiumBlock } from "@/components/home/PremiumBlock";
import { TrustSection } from "@/components/home/TrustSection";
import { WorkYourWay } from "@/components/home/WorkYourWay";
import { ToolShowcase } from "@/components/ToolShowcase";
import { pageMetadata, SITE_DESCRIPTION } from "@/lib/metadata";
import { HERO_CTA } from "@/lib/site";
import { fraunces } from "./home-font";

export const metadata = pageMetadata({ description: SITE_DESCRIPTION, path: "/" });

export default function Home() {
  return (
    <main className={`home-page ${fraunces.variable}`}>
      <section className="home" aria-labelledby="hero-heading">
        <div className="home__hero">
          <p className="eyebrow">Plain-language document tools</p>
          <h1 className="home__title" id="hero-heading">
            Every tool you need to <span className="marker-band">understand</span> what you sign
          </h1>
          <p className="home__lede">Explanations in plain language, with every point quoted from your own document.</p>
          <Link href={HERO_CTA.href} className="btn btn--primary home__cta">
            {HERO_CTA.label}
          </Link>
        </div>
        <HomeDemo />
        <h2 className="sr-only">Tools</h2>
        <ToolShowcase />
      </section>
      <WorkYourWay />
      <TrustSection />
      <PremiumBlock />
    </main>
  );
}
