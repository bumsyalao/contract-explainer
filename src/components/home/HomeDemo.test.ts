import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { DEMO_FILES, DemoVideo, HomeDemo } from "./HomeDemo";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("the home page demo block", () => {
  const html = renderToStaticMarkup(createElement(HomeDemo));

  it("is a figure in a browser-style frame, with the caption and a link to the tool", () => {
    expect(html).toContain('class="demo"');
    expect(html).toContain('class="demo__frame"');
    expect(html).toContain("The sample contract, explained. Every point is quoted from the page.");
    expect(html).toMatch(/<a [^>]*href="\/tools\/explain-contract"[^>]*>Try it yourself<\/a>/);
  });

  it("offers the poster and both sources, WebM first, to anyone without JavaScript", () => {
    expect(html).toContain(`poster="${DEMO_FILES.poster}"`);
    const webm = html.indexOf(`src="${DEMO_FILES.webm}"`);
    const mp4 = html.indexOf(`src="${DEMO_FILES.mp4}"`);
    expect(webm).toBeGreaterThan(-1);
    expect(mp4).toBeGreaterThan(webm);
    expect(html).toContain('type="video/webm"');
    expect(html).toContain('type="video/mp4"');
  });

  it("requests nothing until the visitor starts using the page: a plain play button stands in, and no live video", () => {
    // The only <video> in the server markup sits inside <noscript>, where a browser with JavaScript never loads it.
    const outsideNoscript = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, "");
    expect(outsideNoscript).not.toContain("<video");
    expect(outsideNoscript).not.toContain(DEMO_FILES.poster);
    expect(outsideNoscript).toContain('data-ready="false"');
    expect(outsideNoscript).toMatch(/<button\b[^>]*aria-label="Play the demo"/);
  });

  it("stands in with a drawing made of CSS, because a gradient can never be the largest paint", () => {
    expect(read("src/app/globals.css")).toMatch(/\.demo__screen\s*\{[^}]*background:\s*linear-gradient/);
  });

  it("keeps the screen's shape before the video loads, so the page does not shift", () => {
    expect(read("src/app/globals.css")).toMatch(/\.demo__screen\s*\{[^}]*aspect-ratio:\s*8\s*\/\s*5/);
  });
});

describe("the demo video", () => {
  // React writes autoPlay and playsInline in camel case in static markup. HTML attribute names are not case sensitive.
  const playing = renderToStaticMarkup(createElement(DemoVideo, { reducedMotion: false }));
  const waiting = renderToStaticMarkup(createElement(DemoVideo, { reducedMotion: true }));

  it("autoplays muted and loops, inline, with metadata only, the poster, and both sources", () => {
    expect(playing).toMatch(/<video\b[^>]*\bautoplay=""/i);
    expect(playing).toMatch(/<video\b[^>]*\bmuted=""/i);
    expect(playing).toMatch(/<video\b[^>]*\bloop=""/i);
    expect(playing).toMatch(/<video\b[^>]*\bplaysinline=""/i);
    expect(playing).toMatch(/<video\b[^>]*\bpreload="metadata"/);
    expect(playing).toContain(`poster="${DEMO_FILES.poster}"`);
    expect(playing.indexOf(DEMO_FILES.webm)).toBeLessThan(playing.indexOf(DEMO_FILES.mp4));
  });

  it("plays at once when someone pressed play, even with reduced motion", () => {
    const asked = renderToStaticMarkup(createElement(DemoVideo, { reducedMotion: true, startNow: true }));
    expect(asked).toMatch(/<video\b[^>]*\bautoplay=""/i);
    expect(asked).not.toContain("demo__toggle--start");
  });

  it("describes what it shows to people who cannot see it", () => {
    expect(playing).toMatch(/<video\b[^>]*aria-label="A screen recording of the Explain a contract tool/);
  });

  it("does not autoplay when the person prefers reduced motion, and shows a large play button over the poster", () => {
    expect(waiting).not.toMatch(/\bautoplay\b/i);
    expect(waiting).toContain(`poster="${DEMO_FILES.poster}"`);
    expect(waiting).toContain("demo__toggle--start");
    expect(waiting).toContain('aria-label="Play the demo"');
  });

  it("has a pause button when it autoplays, and it is not the large start button", () => {
    expect(playing).toMatch(/<button\b[^>]*class="demo__toggle"/);
    expect(playing).not.toContain("demo__toggle--start");
  });
});

describe("where the demo sits and what it is made of", () => {
  it("is between the hero text and the tool cards on the home page", () => {
    const page = read("src/app/page.tsx");
    const hero = page.indexOf("home__hero");
    const demo = page.indexOf("<HomeDemo />");
    const tools = page.indexOf("<ToolShowcase />");
    expect(hero).toBeGreaterThan(-1);
    expect(demo).toBeGreaterThan(hero);
    expect(tools).toBeGreaterThan(demo);
  });

  it("lines up with the shared page container, with a 1px line border, a 12px radius and only the site's tokens for colour", () => {
    const css = read("src/app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const block = (name: string) => css.match(new RegExp(`(?:^|\\n)\\.${name}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
    expect(block("demo")).not.toMatch(/max-width/);
    expect(block("demo__frame")).toMatch(/border:\s*1px solid var\(--line\)/);
    expect(block("demo__frame")).toMatch(/border-radius:\s*var\(--radius-md\)/);
    expect(block("demo__caption")).toMatch(/font-size:\s*var\(--text-sm\)/);
    const demoRules = [...css.matchAll(/\.demo[\w-]*[^{]*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");
    expect(demoRules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("ships the four files from the recording, with the video and GIF within their size aims", () => {
    const dir = path.join(root, "public/demo");
    for (const f of ["explain-contract.mp4", "explain-contract.webm", "explain-contract-poster.jpg", "explain-contract.gif"]) {
      expect(existsSync(path.join(dir, f)), f).toBe(true);
    }
    expect(statSync(path.join(dir, "explain-contract.mp4")).size).toBeLessThan(2_000_000);
    expect(statSync(path.join(dir, "explain-contract.gif")).size).toBeLessThan(5_000_000);
  });

  it("never uses the GIF on the website: the video is far smaller and sharper", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const full = path.join(dir, n);
        return statSync(full).isDirectory() ? files(full) : /\.(tsx?|css)$/.test(n) && !/\.test\./.test(n) ? [full] : [];
      });
    for (const f of files(path.join(root, "src"))) expect(readFileSync(f, "utf8"), path.relative(root, f)).not.toContain("explain-contract.gif");
  });

  it("keeps the demo files for an hour at most, because they keep their names when re-recorded", () => {
    expect(read("public/_headers")).toMatch(/\/demo\/\*\s+Cache-Control: public, max-age=3600/);
  });
});
