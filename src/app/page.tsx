import { PremiumBlock } from "@/components/home/PremiumBlock";
import { TrustSection } from "@/components/home/TrustSection";
import { WorkYourWay } from "@/components/home/WorkYourWay";
import { ToolBrowser } from "@/components/ToolBrowser";

export default function Home() {
  return (
    <main>
      <section className="home" aria-labelledby="hero-heading">
        <div className="home__hero">
          <p className="eyebrow">Plain-language document tools</p>
          <h1 className="home__title" id="hero-heading">
            Every tool you need to understand what you sign
          </h1>
          <p className="home__lede">Explanations in plain language, with every point quoted from your own document.</p>
        </div>
        <h2 className="sr-only">Tools</h2>
        <ToolBrowser />
      </section>
      <WorkYourWay />
      <TrustSection />
      <PremiumBlock />
    </main>
  );
}
