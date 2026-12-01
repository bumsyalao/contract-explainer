import { ToolGrid } from "@/components/ToolGrid";

export default function Home() {
  return (
    <main className="home">
      <section className="home__hero">
        <h1 className="home__title">Understand what you sign</h1>
        <p className="home__lede">Tools that explain documents in plain language. Every point is quoted from your document.</p>
      </section>
      <section aria-labelledby="tools-heading" className="home__tools">
        <h2 id="tools-heading" className="sr-only">
          All tools
        </h2>
        <ToolGrid />
      </section>
    </main>
  );
}
