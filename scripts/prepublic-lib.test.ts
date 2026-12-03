import { describe, expect, it } from "vitest";
import {
  findPersonalData,
  findRiskyLogging,
  findSecrets,
  findTrackers,
  findUnguardedRoutes,
  hasDemoLink,
  hasEmDash,
  SECRET_FIXTURE_FILES,
  splitDiffByFile,
  wranglerProblems,
} from "./prepublic-lib";

describe("findSecrets", () => {
  it("catches real-looking keys and never prints them", () => {
    const fake = "gsk_" + "a".repeat(40);
    const f = findSecrets(`const k = "${fake}"`);
    expect(f).toHaveLength(1);
    expect(f[0].kind).toBe("Groq key");
    expect(JSON.stringify(f)).not.toContain(fake);
  });

  it("catches several kinds", () => {
    const text = [
      "AIza" + "B".repeat(35),
      "ghp_" + "c".repeat(36),
      "-----BEGIN RSA PRIVATE KEY-----",
      'password = "hunter2hunter2x"',
    ].join("\n");
    expect(findSecrets(text).map((x) => x.kind)).toEqual(["Google API key", "GitHub token", "private key block", "assigned secret"]);
  });

  it("allows placeholders such as the .env.example values", () => {
    expect(findSecrets("GROQ_API_KEY=your-groq-key-here")).toEqual([]);
    expect(findSecrets('api_key: "your-key-placeholder-1234"')).toEqual([]);
  });

  it("does not flag ordinary code", () => {
    expect(findSecrets("const tokens = estimateTokens(prompt); // token budget")).toEqual([]);
  });
});

describe("findPersonalData", () => {
  it("flags real-looking emails but not the safe ones", () => {
    const f = findPersonalData("a@gmail.com b@example.com noreply@anthropic.com 1+x@users.noreply.github.com");
    expect(f.map((x) => x.text)).toEqual(["a@gmail.com"]);
  });
  it("allows the site's public contact address and no other address at that domain", () => {
    expect(findPersonalData("write to support@unwafffle.com")).toEqual([]);
    expect(findPersonalData("write to jo@unwafffle.com").map((x) => x.text)).toEqual(["jo@unwafffle.com"]);
  });
  it("allows the example IP address ranges and flags any other IP address", () => {
    expect(findPersonalData("from 198.51.100.9 and 203.0.113.5 and 192.0.2.44")).toEqual([]);
    expect(findPersonalData("seen at 84.233.12.201").map((f) => f.kind)).toEqual(["IP address"]);
  });
  it("flags phone-like numbers but not dates or versions", () => {
    expect(findPersonalData("call +44 20 7946 0958 now").map((x) => x.kind)).toEqual(["phone-like number"]);
    expect(findPersonalData("made on 2026-04-02 with version 1.2.3.4567")).toEqual([]);
    expect(findPersonalData('"paidCost": 0.000733065, "other": 0.00918368')).toEqual([]);
  });
  it("flags SSN-like and IBAN-like numbers without printing them", () => {
    const f = findPersonalData("123-45-6789 and GB82WEST12345698765432");
    expect(f.map((x) => x.kind)).toEqual(["SSN-like number", "IBAN-like number"]);
    expect(JSON.stringify(f)).not.toContain("123-45-6789");
  });
});

describe("README checks", () => {
  it("detects em dashes", () => {
    expect(hasEmDash("a — b")).toBe(true);
    expect(hasEmDash("a - b, c")).toBe(false);
  });
  it("needs a real demo link after the Live demo heading", () => {
    expect(hasDemoLink("## Live demo\nhttps://contract-explainer-abc.vercel.app")).toBe(true);
    expect(hasDemoLink("## Live demo\n**https://unwafffle.com**")).toBe(true);
    expect(hasDemoLink("## Live demo\nTODO add link")).toBe(false);
    expect(hasDemoLink("no link here")).toBe(false);
  });
});

describe("splitDiffByFile and fixtures", () => {
  const diff = [
    "diff --git a/src/a.ts b/src/a.ts\n+const x = 1;",
    "diff --git a/scripts/prepublic-lib.test.ts b/scripts/prepublic-lib.test.ts\n+fake",
  ].join("\n");

  it("splits a diff into one chunk per file with its path", () => {
    expect(splitDiffByFile(diff).map((c) => c.path)).toEqual(["src/a.ts", "scripts/prepublic-lib.test.ts"]);
  });

  it("lets the scanner skip only the named fixture file", () => {
    expect(SECRET_FIXTURE_FILES.has("scripts/prepublic-lib.test.ts")).toBe(true);
    expect(SECRET_FIXTURE_FILES.has("src/lib/redact/fixtures.ts")).toBe(true);
    expect(SECRET_FIXTURE_FILES.has("src/a.ts")).toBe(false);
    expect(SECRET_FIXTURE_FILES.size).toBe(2);
  });
});

describe("findUnguardedRoutes", () => {
  const route = (text: string, path = "src/app/api/x/route.ts") => [{ path, text }];
  it("flags a POST route that does not call guardRequest", () => {
    expect(findUnguardedRoutes(route("export async function POST(r: Request) { return handle(r); }"))).toEqual(["src/app/api/x/route.ts"]);
  });
  it("accepts a guarded POST route, and ignores GET-only routes and other files", () => {
    expect(findUnguardedRoutes(route("export async function POST(r: Request) { const s = await guardRequest(r, 'ask'); return s; }"))).toEqual([]);
    expect(findUnguardedRoutes(route("export async function GET() { return Response.json({}); }"))).toEqual([]);
    expect(findUnguardedRoutes([{ path: "src/lib/x.ts", text: "export function POST() {}" }])).toEqual([]);
  });
});

describe("findRiskyLogging", () => {
  it("flags console.log, info and debug", () => {
    expect(findRiskyLogging('console.log("hi")').map((f) => f.kind)).toEqual(["console.log"]);
    expect(findRiskyLogging("console.debug(x)")).toHaveLength(1);
  });
  it("flags an error or warn call that mentions request data", () => {
    expect(findRiskyLogging("console.error(`failed ${body}`)")).toHaveLength(1);
    expect(findRiskyLogging("console.warn(req.url)")).toHaveLength(1);
  });
  it("allows logging only an error's name", () => {
    expect(findRiskyLogging("console.error(`[api] ${describeForLog(err)}`)")).toEqual([]);
    expect(findRiskyLogging("console.error(`[billing] ${err instanceof Error ? err.name : 'error'}`)")).toEqual([]);
    expect(findRiskyLogging("console.error('[billing] provider returned an unsafe redirect')")).toEqual([]);
  });
});

describe("findTrackers", () => {
  it("finds analytics and error trackers", () => {
    const hits = findTrackers([
      { path: "package.json", text: '"@sentry/nextjs": "1"' },
      { path: "a.tsx", text: "gtag('config')" },
      { path: "b.tsx", text: "fine" },
    ]);
    expect(hits).toEqual(["package.json", "a.tsx"]);
  });
});

describe("wranglerProblems", () => {
  const ok = `{
    "main": "cloudflare/worker.mjs",
    "observability": { "enabled": false },
    "vars": { "DAILY_SPEND_LIMIT_USD": "1.50", "MONTHLY_SPEND_LIMIT_USD": "4.00" },
    "durable_objects": { "bindings": [{ "name": "LEDGER", "class_name": "LedgerObject" }] },
    "migrations": [{ "tag": "v1", "new_sqlite_classes": ["LedgerObject"] }],
    "ratelimits": [{"name":"ANALYZE_LIMITER"},{"name":"ASK_LIMITER"},{"name":"CHECKOUT_LIMITER"}]
  }`;
  it("is quiet for a good config", () => expect(wranglerProblems(ok)).toEqual([]));
  it("flags logging switched on and missing limiters, and ignores comments", () => {
    expect(wranglerProblems(ok.replace("false", "true"))).toEqual(["Workers Logs are switched on"]);
    expect(wranglerProblems(ok.replace(/"ratelimits": \[.*\]/, '"ratelimits": []'))).toHaveLength(3);
    expect(wranglerProblems(`// "enabled": true\n${ok}`)).toEqual([]);
  });
  it("flags a config that lost the spending ledger", () => {
    expect(wranglerProblems(ok.replace('"name": "LEDGER"', '"name": "OTHER"'))).toEqual(["no LEDGER Durable Object binding for the spending ledger"]);
    expect(wranglerProblems(ok.replace("new_sqlite_classes", "new_classes"))).toEqual(["no migration that creates the LedgerObject class"]);
    expect(wranglerProblems(ok.replace("cloudflare/worker.mjs", ".open-next/worker.js"))).toEqual(["main is not cloudflare/worker.mjs, which exports the ledger class"]);
    expect(wranglerProblems(ok.replace('"DAILY_SPEND_LIMIT_USD": "1.50", ', ""))).toEqual(["DAILY_SPEND_LIMIT_USD is not set"]);
  });
});
