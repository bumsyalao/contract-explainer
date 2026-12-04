import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/** Reads a .jsonc file: comments are removed, then it is plain JSON. */
function jsonc(file: string) {
  const text = readFileSync(file, "utf8").replace(/^\s*\/\/.*$/gm, "");
  return JSON.parse(text);
}

const live = jsonc("wrangler.jsonc");
const preview = jsonc("wrangler.preview.jsonc");

describe("the preview Worker config (wrangler.preview.jsonc)", () => {
  it("is a different Worker from the live site, with no routes, so it cannot take over unwafffle.com", () => {
    expect(preview.name).not.toBe(live.name);
    expect(preview.routes).toBeUndefined();
    expect(preview.route).toBeUndefined();
    expect(preview.workers_dev).toBe(true);
  });

  it("cannot spend money: the AI is off, payments are off and both spending ceilings are zero", () => {
    expect(preview.vars.LIVE_ANALYSIS).toBe("off");
    expect(preview.vars.PAYMENTS_ENABLED).toBe("off");
    expect(preview.vars.DAILY_SPEND_LIMIT_USD).toBe("0");
    expect(preview.vars.MONTHLY_SPEND_LIMIT_USD).toBe("0");
  });

  it("holds no keys or secrets in the file", () => {
    const text = readFileSync("wrangler.preview.jsonc", "utf8");
    expect(text).not.toMatch(/gsk_|sk-|0x4AAAAA/);
    expect(Object.keys(preview.vars).filter((k) => /KEY|SECRET|(^|_)TOKEN$/i.test(k))).toEqual([]);
  });

  it("shares no rate limit counters with the live site", () => {
    const ids = (c: { ratelimits: { namespace_id: string }[] }) => c.ratelimits.map((r) => r.namespace_id);
    for (const id of ids(preview)) expect(ids(live)).not.toContain(id);
    expect(preview.ratelimits.map((r: { name: string }) => r.name).sort()).toEqual(live.ratelimits.map((r: { name: string }) => r.name).sort());
  });

  it("has its own spending ledger and runs the same code as the live site", () => {
    expect(preview.durable_objects).toEqual(live.durable_objects);
    expect(preview.migrations).toEqual(live.migrations);
    expect(preview.main).toBe(live.main);
    expect(preview.assets).toEqual(live.assets);
  });
});

describe("the preview workflow", () => {
  const workflow = readFileSync(".github/workflows/preview-cloudflare.yml", "utf8");
  const main = readFileSync(".github/workflows/deploy-cloudflare.yml", "utf8");

  it("runs for every branch except main, and deploys only the preview Worker", () => {
    expect(workflow).toMatch(/branches-ignore:\s*\[main\]/);
    expect(workflow).toContain("wrangler deploy --config wrangler.preview.jsonc");
    // Never the live deploy: not the npm script, not the plain wrangler config.
    expect(workflow).not.toContain("cf:deploy");
    expect(workflow).not.toMatch(/wrangler deploy(?! --config wrangler\.preview\.jsonc)/);
  });

  it("leaves the deploy for main as it was: main only", () => {
    expect(main).toMatch(/push:\s*\n\s*branches: \[main\]/);
    expect(main).toContain("npm run cf:deploy");
  });

  it("only runs in the owner's repository, with read-only repository permissions", () => {
    expect(workflow).toContain("github.repository == 'bumsyalao/contract-explainer'");
    expect(workflow).toMatch(/permissions:\s*\n\s*contents: read/);
  });
});
