/**
 * Records the home page demo from the real "Explain a contract" tool, then encodes the files the site uses.
 *
 *   npm run build && npm run demo:record
 *
 * It starts the production build on a spare port (or uses DEMO_URL if you set one), opens the tool in
 * Chromium at 1280x800 in the light theme, and plays one calm run with the built-in sample contract:
 *
 *   a. the tool page, then "Try the sample contract"
 *   b. the key terms
 *   c. the risk list, scrolled, then one risk clicked so the document jumps to the highlighted clause
 *   d. one question from the sample, and its cited answer
 *
 * The sample path uses saved results (/api/sample and saved answers), so no model is called and no real or
 * personal document appears. The script checks that: it stops if any request goes to a live analysis route.
 *
 * It also stops, and writes nothing, if anything on screen is broken or slow: a console error, a failed or
 * error response, a step that does not show up in time, or a total length outside 14 to 21 seconds.
 *
 * Needs: ffmpeg, and Chromium for Playwright (npx playwright install chromium). Writes to public/demo/:
 *   explain-contract.mp4          H.264, no audio, 1280 wide, under 2 MB
 *   explain-contract.webm         VP9, no audio, 1280 wide
 *   explain-contract-poster.jpg   a sharp frame showing the findings
 *   explain-contract.gif          800 wide, under 5 MB, for LinkedIn and the README (not used on the site)
 *
 * Settings (all optional): DEMO_URL, DEMO_PORT, KEEP_RAW=1 (keep the raw recording and print where it is).
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, type Locator, type Page } from "playwright";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public", "demo");
const PORT = Number(process.env.DEMO_PORT ?? 3917);
const BASE = process.env.DEMO_URL ?? `http://127.0.0.1:${PORT}`;
const VIEW = { width: 1280, height: 800 };

// How slow is too slow, and how long the finished demo may be.
const READY_MS = 3000;
const STEP_MS = 2000;
const MIN_SECONDS = 14;
const MAX_SECONDS = 21;
// Decimal megabytes, which is what file managers and upload forms show.
const MP4_MAX_BYTES = 2_000_000;
const GIF_MAX_BYTES = 5_000_000;

// The button text, from questionLabel in src/lib/ui/labels.ts.
const SAMPLE_QUESTION = "When am I paid? What if I am late?";
const RISK_TITLE = "Uncapped contractor liability";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fail(message: string): never {
  throw new Error(message);
}

// ---------- the app ----------

async function startServer(): Promise<ChildProcess | null> {
  if (process.env.DEMO_URL) return null;
  if (!existsSync(path.join(ROOT, ".next", "BUILD_ID"))) fail("There is no production build. Run `npm run build` first.");
  const next = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  // A new process group, so the server and the worker it starts can both be stopped at the end.
  const child = spawn(process.execPath, [next, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    cwd: ROOT,
    detached: true,
    stdio: "ignore",
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
  });
  return child;
}

function stopServer(child: ChildProcess | null) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    // Already gone.
  }
}

async function waitForApp() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/sample`);
      if (res.ok) return;
    } catch {
      // Not up yet.
    }
    await sleep(300);
  }
  fail(`The app did not answer at ${BASE} within 30 seconds.`);
}

// ---------- the recording helpers ----------

/**
 * A mouse pointer that glides. A recorded browser has no visible pointer, and moving it in one jump would
 * look like a cut, so this draws a pointer that follows the real mouse with a smooth transition. It exists
 * only in the recording. It is not part of the site.
 */
const POINTER_SCRIPT = `
// tsx adds __name() calls to functions that Playwright sends into the page. Give the page a harmless one.
window.__name = window.__name || ((fn) => fn);
(() => {
  const GLIDE_MS = 700;
  function make() {
    if (document.getElementById("demo-pointer")) return;
    const el = document.createElement("div");
    el.id = "demo-pointer";
    el.style.cssText = "position:fixed;left:0;top:0;width:24px;height:24px;z-index:2147483647;pointer-events:none;" +
      "transform:translate(760px,560px);transition:transform " + GLIDE_MS + "ms cubic-bezier(.45,.05,.25,1);will-change:transform;";
    el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" style="display:block;filter:drop-shadow(0 1px 2px rgba(22,33,58,.35))"><path d="M3 2l15 9.5-6.4 1.4 3.7 6.6-2.8 1.6-3.7-6.6L4.5 19z" fill="#fff" stroke="#16213a" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(el);
    document.addEventListener("mousemove", (e) => { el.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"; }, true);
    document.addEventListener("mousedown", () => { el.firstChild.animate([{ transform: "scale(1)" }, { transform: "scale(.82)" }, { transform: "scale(1)" }], { duration: 220 }); }, true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", make); else make();
})();
`;

async function glideTo(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) fail("Cannot find where to move the pointer.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(780); // the glide takes 700 ms
}

async function clickOn(page: Page, target: Locator) {
  await glideTo(page, target);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
}

/** Scrolls a pane with an eased motion, so the recording shows movement and not a jump. */
async function easeScroll(page: Page, pane: Locator, toTop: number, ms: number) {
  await pane.evaluate(
    (el, args) =>
      new Promise<void>((resolve) => {
        const from = el.scrollTop;
        const start = performance.now();
        const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / args.ms);
          el.scrollTop = from + (args.toTop - from) * ease(t);
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      }),
    { toTop, ms },
  );
}

/** Scroll position that puts an element a little below the top of its pane. */
async function offsetIn(target: Locator, gap: number) {
  const top = await target.evaluate(
    (el, g) => {
      const p = el.closest(".pane") as HTMLElement;
      return el.getBoundingClientRect().top - p.getBoundingClientRect().top + p.scrollTop - g;
    },
    gap,
  );
  return Math.max(0, top);
}

// ---------- encoding ----------

function ffmpeg(args: string[]) {
  const res = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
  if (res.status !== 0) fail(`ffmpeg failed: ffmpeg ${args.join(" ")}`);
}

const size = (file: string) => statSync(file).size;
const mb = (bytes: number) => `${(bytes / 1_000_000).toFixed(2)} MB`;

/** Tries each setting in turn and keeps the first result that fits the size limit. */
function encodeUnder(limit: number, label: string, out: string, attempts: string[][]) {
  for (const extra of attempts) {
    ffmpeg(extra);
    if (size(out) <= limit) return;
  }
  fail(`${label} is ${mb(size(out))}, over the ${mb(limit)} limit, even at the lowest setting.`);
}

function encodeAll(outDir: string, raw: string, trimStart: number, length: number, posterPng: string) {
  const t = ["-ss", trimStart.toFixed(2), "-t", length.toFixed(2)];
  const mp4 = path.join(outDir, "explain-contract.mp4");
  const webm = path.join(outDir, "explain-contract.webm");
  const gif = path.join(outDir, "explain-contract.gif");
  const poster = path.join(outDir, "explain-contract-poster.jpg");

  encodeUnder(
    MP4_MAX_BYTES,
    "The MP4",
    mp4,
    [24, 27, 30, 33].map((crf) => [
      "-i", raw, ...t, "-an",
      "-vf", "scale=1280:-2:flags=lanczos,format=yuv420p",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", String(crf), "-movflags", "+faststart", mp4,
    ]),
  );

  encodeUnder(
    MP4_MAX_BYTES,
    "The WebM",
    webm,
    [34, 38, 42].map((crf) => [
      "-i", raw, ...t, "-an",
      "-vf", "scale=1280:-2:flags=lanczos,format=yuv420p",
      "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", String(crf), "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", webm,
    ]),
  );

  encodeUnder(
    GIF_MAX_BYTES,
    "The GIF",
    gif,
    // Flat interface colours need no dithering, which keeps the GIF small. Fewer frames and colours only if needed.
    [
      [10, 64],
      [10, 48],
      [8, 48],
      [6, 48],
    ].map(([fps, colors]) => [
      "-i", raw, ...t,
      "-filter_complex",
      `fps=${fps},scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
      "-loop", "0", gif,
    ]),
  );

  ffmpeg(["-i", posterPng, "-vf", "scale=1280:-2:flags=lanczos", "-q:v", "5", poster]);

  return [mp4, webm, gif, poster];
}

// ---------- the run ----------

async function record(workDir: string) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: VIEW,
    colorScheme: "light",
    reducedMotion: "no-preference",
    deviceScaleFactor: 1,
    recordVideo: { dir: workDir, size: VIEW },
  });
  await context.addInitScript(POINTER_SCRIPT);
  const page = await context.newPage();
  const origin = new URL(BASE).origin;

  const problems: string[] = [];
  const liveCalls: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`console error: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()}`));
  page.on("response", (r) => r.url().startsWith(origin) && r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (pathname === "/api/ask" || pathname === "/api/analyze-text") liveCalls.push(pathname);
  });
  const healthy = (where: string) => {
    if (liveCalls.length) fail(`A live analysis route was called (${liveCalls.join(", ")}). The demo must use only the saved sample.`);
    if (problems.length) fail(`Something is broken ${where}:\n  ${problems.join("\n  ")}`);
  };
  const appears = async (what: string, target: Locator, ms = STEP_MS) => {
    const t = Date.now();
    try {
      await target.waitFor({ state: "visible", timeout: ms });
    } catch {
      // A picture of the screen at the moment of failure, for finding out why.
      if (process.env.DEMO_DEBUG) await page.screenshot({ path: process.env.DEMO_DEBUG });
      fail(`${what} did not appear within ${ms} ms. The app is slow or broken, so nothing was recorded.`);
    }
    return Date.now() - t;
  };

  const opened = Date.now();
  await page.goto(`${BASE}/tools/explain-contract`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await appears("The tool page", page.getByRole("button", { name: "Try the sample contract" }));
  healthy("while opening the tool page");
  // The recording starts when the page is made, so the first moments are blank. Cut those off.
  const trimStart = (Date.now() - opened) / 1000 + 0.2;
  const begin = Date.now();
  const timings: Record<string, number> = {};

  // a. The tool page, then the sample.
  await sleep(1100);
  const sampleButton = page.getByRole("button", { name: "Try the sample contract" });
  await clickOn(page, sampleButton);
  const findings = page.locator("#findings");
  timings["sample ready"] = await appears("The sample result", findings, READY_MS);
  await page.locator(".risk").first().waitFor({ state: "visible", timeout: STEP_MS });
  healthy("after the sample loaded");
  await sleep(1000);

  // b. Key terms.
  await clickOn(page, page.getByRole("tab", { name: /Key terms/ }));
  timings["key terms"] = await appears("The key terms", page.locator(".term").first());
  if ((await page.locator(".term").count()) < 5) fail("The key terms list is shorter than expected.");
  healthy("on the key terms");
  await sleep(1200);
  const pane = page.locator(".pane--findings");
  await easeScroll(page, pane, 360, 1000);
  await sleep(400);
  await easeScroll(page, pane, 0, 700);

  // c. Risks: scroll the list, then click one so the document jumps to the highlighted clause.
  await clickOn(page, page.getByRole("tab", { name: /Risks/ }));
  timings["risks"] = await appears("The risk list", page.locator(".risk").first());
  const risk = page.locator(".risk", { hasText: RISK_TITLE });
  if ((await risk.count()) !== 1) fail(`Expected one risk titled "${RISK_TITLE}", found ${await risk.count()}.`);
  await sleep(300);
  await easeScroll(page, pane, await offsetIn(risk, 140), 1800);
  await sleep(300);
  await clickOn(page, risk.locator(".risk__title"));
  const mark = page.locator("mark#active-quote");
  timings["document jump"] = await appears("The highlighted clause", mark, 2500);
  // The jump is a smooth scroll. Wait until the highlight sits inside the document pane's view.
  await page.waitForFunction(() => {
    const m = document.getElementById("active-quote");
    const p = document.querySelector(".pane--document");
    if (!m || !p) return false;
    const a = m.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    return a.top >= b.top && a.bottom <= b.bottom;
  }, undefined, { timeout: 3500 });
  const sheetLabel = await mark.evaluate((el) => el.closest("article")?.getAttribute("aria-label") ?? "");
  if (!/^Page \d+$/.test(sheetLabel)) fail("The highlighted clause is not on a page of the document.");
  healthy("after the document jumped to the clause");
  await sleep(900);
  // The poster: the findings and the highlighted clause, with no pointer in the picture.
  await page.evaluate(() => ((document.getElementById("demo-pointer") as HTMLElement).style.visibility = "hidden"));
  const posterPng = path.join(workDir, "poster.png");
  await page.screenshot({ path: posterPng });
  await page.evaluate(() => ((document.getElementById("demo-pointer") as HTMLElement).style.visibility = "visible"));
  await sleep(700);

  // d. One question from the sample, and its cited answer. The tabs are at the top of the pane, so scroll back up.
  await easeScroll(page, pane, 0, 800);
  await sleep(200);
  await clickOn(page, page.getByRole("tab", { name: /Ask a question/ }));
  const chip = page.getByRole("button", { name: SAMPLE_QUESTION, exact: true });
  await appears("The saved question", chip);
  // The questions can start below the window. The pointer only reaches what is on screen, so bring them up first.
  await easeScroll(page, pane, await offsetIn(chip, 400), 500);
  await clickOn(page, chip);
  timings["answer"] = await appears("The cited answer", page.locator(".answer .cite").first());
  if (!(await page.locator(".answer__text").first().innerText()).trim()) fail("The answer is empty.");
  healthy("after the answer appeared");
  // The answer sits below the form. Bring it up so the answer and its quote are on screen for the last pause.
  await sleep(300);
  await easeScroll(page, pane, await offsetIn(page.locator(".answer").first(), 150), 900);
  await sleep(1900);

  const length = (Date.now() - begin) / 1000 + 0.3;
  const horizontalScroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (horizontalScroll) fail("The page scrolls sideways at 1280 wide.");
  healthy("at the end");
  await context.close();
  const raw = await page.video()?.path();
  await browser.close();
  if (!raw) fail("The browser did not save a recording.");

  console.log(`Recorded ${length.toFixed(1)} s. Waits: ${Object.entries(timings).map(([k, v]) => `${k} ${v} ms`).join(", ")}`);
  if (length < MIN_SECONDS || length > MAX_SECONDS) fail(`The run is ${length.toFixed(1)} s. It should be ${MIN_SECONDS} to ${MAX_SECONDS} s.`);
  return { raw, trimStart, length, posterPng };
}

async function main() {
  if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0) fail("ffmpeg is not installed.");
  const workDir = mkdtempSync(path.join(os.tmpdir(), "unwafffle-demo-"));
  const server = await startServer();
  try {
    await waitForApp();
    const { raw, trimStart, length, posterPng } = await record(workDir);
    // Encode into a temporary folder first, so a failed encode never leaves a half-made set in public/demo.
    const staging = path.join(workDir, "out");
    mkdirSync(staging);
    const made = encodeAll(staging, raw, trimStart, length, posterPng);
    mkdirSync(OUT, { recursive: true });
    console.log("Wrote:");
    for (const file of made) {
      const dest = path.join(OUT, path.basename(file));
      copyFileSync(file, dest);
      console.log(`  ${path.relative(ROOT, dest)}  ${mb(size(dest))}`);
    }
  } finally {
    stopServer(server);
    if (process.env.KEEP_RAW) console.log(`Raw recording kept in ${workDir}`);
    else rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(`\nDemo not recorded.\n${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
