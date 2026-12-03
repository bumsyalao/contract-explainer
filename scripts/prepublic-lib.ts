/** Pure helpers for the pre-public checklist. Kept separate so they can be tested. */

const SECRET_PATTERNS: { name: string; re: RegExp }[] = [
  { name: "Groq key", re: /gsk_[A-Za-z0-9]{20,}/ },
  { name: "Google API key", re: /AIza[0-9A-Za-z_-]{30,}/ },
  { name: "OpenAI-style key", re: /\bsk-[A-Za-z0-9]{20,}/ },
  { name: "GitHub token", re: /\b(ghp|gho|ghs|ghu)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}/ },
  { name: "Slack token", re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    name: "assigned secret",
    re: /\b(api[_-]?key|secret|token|password|passwd)\b\s*[:=]\s*["'][^"'\s]{12,}["']/i,
  },
];

/** Obvious placeholders are fine to commit. */
const PLACEHOLDER = /your-|placeholder|example|changeme|xxxx|\.\.\.|<[^>]+>/i;

export type Finding = { kind: string; line: number; text: string };

export function findSecrets(text: string): Finding[] {
  const out: Finding[] = [];
  text.split("\n").forEach((line, i) => {
    for (const p of SECRET_PATTERNS) {
      const m = p.re.exec(line);
      if (m && !PLACEHOLDER.test(m[0])) {
        // Never print the secret itself, only where it is.
        out.push({ kind: p.name, line: i + 1, text: line.slice(0, 40).replace(/\S{12,}/g, "[redacted]") });
      }
    }
  });
  return out;
}

/** Addresses that are meant to be public: the site's contact address, and no-reply and example addresses. */
const SAFE_EMAIL = /@(example\.(com|org|net)|users\.noreply\.github\.com)$|^noreply@anthropic\.com$|^support@unwafffle\.com$/i;

/** The three address blocks reserved for examples (RFC 5737). Safe to put in tests and docs. */
const DOCUMENTATION_IPV4 = /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Things that might be real personal data. These need a human look, they are not proof. */
export function findPersonalData(text: string): Finding[] {
  const out: Finding[] = [];
  text.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
      if (!SAFE_EMAIL.test(m[0])) out.push({ kind: "email address", line: i + 1, text: m[0] });
    }
    for (const m of line.matchAll(/(?<![\d.])\+?\d[\d\s().-]{8,}\d(?![\d.])/g)) {
      const digits = m[0].replace(/\D/g, "");
      // An IP address is not a phone number. Example addresses are fine, any other one is flagged as an address.
      if (IPV4.test(m[0].trim())) {
        if (!DOCUMENTATION_IPV4.test(m[0].trim())) out.push({ kind: "IP address", line: i + 1, text: m[0].trim() });
        continue;
      }
      // Skip things that are clearly not phone numbers: dates, long ids, package versions.
      const ssnShaped = /^\d{3}-\d{2}-\d{4}$/.test(m[0].trim());
      // A plain decimal (a price, a ratio) is not a phone number.
      const decimal = /^\d+\.\d+$/.test(m[0].trim());
      if (!ssnShaped && !decimal && digits.length >= 9 && digits.length <= 15 && /[\s().+-]/.test(m[0]) && !/^\d{4}-\d{2}-\d{2}/.test(m[0])) {
        out.push({ kind: "phone-like number", line: i + 1, text: m[0].trim() });
      }
    }
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(line)) out.push({ kind: "SSN-like number", line: i + 1, text: "[redacted]" });
    if (/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/.test(line)) out.push({ kind: "IBAN-like number", line: i + 1, text: "[redacted]" });
  });
  return out;
}

export function hasEmDash(text: string): boolean {
  return text.includes("—");
}

export function hasDemoLink(readme: string): boolean {
  const section = readme.split("Live demo")[1]?.slice(0, 200) ?? "";
  return /https:\/\/[^\s)*]+\.[a-z]{2,}[^\s)*]*/i.test(section) && !/TODO|your-demo-link|coming soon/i.test(section);
}

/**
 * Files that contain deliberately fake secrets so the scanner itself can be tested.
 * They are skipped by the secret scan (and only by it). Keep this list as short as possible.
 */
export const SECRET_FIXTURE_FILES = new Set(["scripts/prepublic-lib.test.ts", "src/lib/redact/fixtures.ts"]);

/** Split the output of `git show -p` into one chunk per file, so fixtures can be skipped. */
export function splitDiffByFile(diff: string): { path: string; text: string }[] {
  const chunks: { path: string; text: string }[] = [];
  for (const part of diff.split(/^diff --git /m)) {
    if (!part.trim()) continue;
    const header = /^a\/(.+?) b\//.exec(part);
    chunks.push({ path: header ? header[1] : "", text: part });
  }
  return chunks;
}

// ------------------------------------------------------------------ routes, logging, trackers

/**
 * API routes that accept a POST must call guardRequest (rate limit, kill switch, human check) before
 * doing anything. Takes the route files as {path, text}. Returns the paths that do not.
 */
export function findUnguardedRoutes(files: { path: string; text: string }[]): string[] {
  return files
    .filter((f) => /\/route\.ts$/.test(f.path) && /export\s+(async\s+)?function\s+POST\b/.test(f.text) && !/\bguardRequest\(/.test(f.text))
    .map((f) => f.path);
}

/**
 * Logging that could capture a document: any console.log, info or debug call, and any console call
 * that mentions a request, a body, text, pages, clauses or a question. The one allowed pattern is
 * logging an error's name through describeForLog or `.name`.
 */
export function findRiskyLogging(text: string): Finding[] {
  const out: Finding[] = [];
  text.split("\n").forEach((line, i) => {
    const m = /console\.(log|info|debug|warn|error|trace|dir)\s*\(/.exec(line);
    if (!m) return;
    const args = line.slice(m.index);
    if (m[1] !== "error" && m[1] !== "warn") out.push({ kind: `console.${m[1]}`, line: i + 1, text: line.trim().slice(0, 60) });
    else if (/\b(body|req|request|text|pages|clauses|question|raw|json|document)\b/i.test(args.replace(/describeForLog\([^)]*\)/g, "").replace(/\.name\b/g, ""))) {
      out.push({ kind: "console call that may include request data", line: i + 1, text: line.trim().slice(0, 60) });
    }
  });
  return out;
}

const TRACKERS = /sentry|datadog|logrocket|posthog|mixpanel|segment\.|hotjar|fullstory|google-analytics|googletagmanager|gtag\(|plausible|@vercel\/analytics|@vercel\/speed-insights|amplitude|clarity\.ms/i;

/** Analytics or error-tracking code or packages, which could see page content or request bodies. */
export function findTrackers(texts: { path: string; text: string }[]): string[] {
  return texts.filter((f) => TRACKERS.test(f.text)).map((f) => f.path);
}

/** Problems in wrangler.jsonc: logging switched on, or a missing rate limiter for a limited route. */
export function wranglerProblems(text: string): string[] {
  const code = text.replace(/\/\/.*$/gm, "");
  const problems: string[] = [];
  if (/"observability"\s*:\s*\{[^}]*"enabled"\s*:\s*true/.test(code)) problems.push("Workers Logs are switched on");
  for (const name of ["ANALYZE_LIMITER", "ASK_LIMITER", "CHECKOUT_LIMITER"]) if (!code.includes(`"${name}"`)) problems.push(`no ${name} rate limiter`);
  // The spending ledger. Without the binding the Worker refuses to run, so a deploy that lost it would take analysis down.
  if (!/"durable_objects"\s*:\s*\{[^}]*"name"\s*:\s*"LEDGER"[^}]*"class_name"\s*:\s*"LedgerObject"/.test(code)) problems.push("no LEDGER Durable Object binding for the spending ledger");
  if (!/"new_sqlite_classes"\s*:\s*\[[^\]]*"LedgerObject"/.test(code)) problems.push("no migration that creates the LedgerObject class");
  if (!/"main"\s*:\s*"cloudflare\/worker\.mjs"/.test(code)) problems.push("main is not cloudflare/worker.mjs, which exports the ledger class");
  for (const name of ["DAILY_SPEND_LIMIT_USD", "MONTHLY_SPEND_LIMIT_USD"]) if (!new RegExp(`"${name}"\\s*:\\s*"[0-9.]+"`).test(code)) problems.push(`${name} is not set`);
  return problems;
}
