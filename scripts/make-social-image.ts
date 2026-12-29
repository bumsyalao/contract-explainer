/**
 * Draws the picture shown when a link to the site is shared (public/social-card.png, 1200x630).
 *
 *   npm run build && npm start        in one terminal
 *   npx tsx scripts/make-social-image.ts
 *
 * It borrows the running site's own stylesheet, so the fonts and colours are the real ones. It stops if the brand
 * fonts did not load, because a silent fallback font is easy to miss. Set SITE_URL to use another address.
 */
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.SITE_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "public", "social-card.png");

const CARD = `
<div style="box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;width:1200px;height:630px;padding:0 90px;background:var(--panel);color:var(--ink)">
  <div class="wordmark" style="font-size:104px;line-height:1.1">Unwa<span class="marker-band">fff</span>le</div>
  <div style="margin-top:28px;font-family:var(--font-serif);font-weight:500;font-size:60px;line-height:1.2;letter-spacing:-0.01em">Understand what you sign</div>
  <div style="margin-top:24px;color:var(--ink-soft);font-size:32px;line-height:1.4">Plain-language explanations.<br>Every point is quoted from your document.</div>
  <div style="margin-top:44px;padding-top:26px;border-top:2px solid var(--line);color:var(--ink-soft);font-weight:500;font-size:26px;line-height:1.4">unwafffle.com</div>
</div>`;

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/about`, { waitUntil: "networkidle" });
    await page.evaluate((html) => (document.body.innerHTML = html), CARD);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family).join(", "));
    if (!/Source Serif/.test(loaded) || !/Inter/.test(loaded)) throw new Error(`The brand fonts did not load. Loaded: ${loaded || "none"}`);
    await page.screenshot({ path: OUT });
    console.log(`Wrote ${path.relative(process.cwd(), OUT)}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
