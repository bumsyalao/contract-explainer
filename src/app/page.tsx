import { HomeDemo } from "@/components/home/HomeDemo";
import { PremiumBlock } from "@/components/home/PremiumBlock";
import { TrustSection } from "@/components/home/TrustSection";
import { WorkYourWay } from "@/components/home/WorkYourWay";
import { ToolBrowser } from "@/components/ToolBrowser";
import { fraunces } from "./home-font";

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
        </div>
        <HomeDemo />
        <h2 className="sr-only">Tools</h2>
        <ToolBrowser />
      </section>
      <WorkYourWay />
      <TrustSection />
      <PremiumBlock />
    </main>
  );
}
