import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Copy rules for everything people read on the site: no em dashes, and none of the words that
 * would make the product sound like it gives legal advice or a verdict. The only allowed mention
 * of legal advice is the disclaimer "not legal advice".
 */

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(tsx|ts)$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

const root = process.cwd();
const copyFiles = [...files(path.join(root, "src/components")), ...files(path.join(root, "src/app")), path.join(root, "src/lib/tools/registry.ts")];

const BANNED = [/\blawyers?\b/i, /legal review/i, /safe to sign/i, /\bapproved\b/i, /\bguaranteed?\b/i];

describe("copy rules", () => {
  it("finds the files to check", () => {
    expect(copyFiles.length).toBeGreaterThan(10);
  });

  it("has no em dashes in components, pages or the tool registry", () => {
    for (const f of copyFiles) expect(readFileSync(f, "utf8"), path.relative(root, f)).not.toContain("—");
  });

  it("does not use words that sound like legal advice or a verdict", () => {
    for (const f of copyFiles) {
      const text = readFileSync(f, "utf8");
      for (const re of BANNED) expect(text, `${path.relative(root, f)} matches ${re}`).not.toMatch(re);
    }
  });

  it("mentions legal advice only as a disclaimer, or as the question the FAQ answers with no", () => {
    for (const f of copyFiles) {
      const hits = readFileSync(f, "utf8").match(/.{0,12}legal advice/gi) ?? [];
      for (const h of hits) expect(h.toLowerCase(), `${path.relative(root, f)}: ${h}`).toMatch(/not legal advice|is not legal advice|is this legal advice/);
    }
  });
});

describe("the redaction tool stays offline", () => {
  const offline = ["RedactTool.tsx", "useDocumentReview.ts", "FileDrop.tsx", "RedactionReview.tsx"].map((n) => path.join(root, "src/components", n));

  it("does not import the API client or call fetch with a document", () => {
    for (const f of offline) {
      const text = readFileSync(f, "utf8");
      expect(text, path.relative(root, f)).not.toMatch(/lib\/ui\/client/);
      expect(text, path.relative(root, f)).not.toMatch(/\/api\//);
    }
  });

  it("only fetches the made-up example PDF, from its own site", () => {
    const hook = readFileSync(path.join(root, "src/components/useDocumentReview.ts"), "utf8");
    expect(hook.match(/fetch\(/g)?.length).toBe(1);
    expect(hook).toContain("readExample");
  });
});

describe("trust claims", () => {
  const trustFiles = [path.join(root, "src/components/home/TrustSection.tsx"), path.join(root, "src/app/privacy-and-trust/page.tsx")];

  it("claims no certifications or compliance", () => {
    for (const f of trustFiles) {
      const text = readFileSync(f, "utf8");
      expect(text, path.relative(root, f)).not.toMatch(/certif|compliant|HIPAA|SOC ?2|ISO ?27001|GDPR|end-to-end/i);
    }
  });

  it("mentions the AI provider's data retention only as its setting, never as a guarantee or a promise of our own", () => {
    const page = readFileSync(trustFiles[1], "utf8");
    expect(page).toMatch(/zero data retention setting/);
    expect(page).toMatch(/Groq describes it/);
    expect(page).toMatch(/we cannot promise more than they do/);
    for (const f of trustFiles) expect(readFileSync(f, "utf8"), path.relative(root, f)).not.toMatch(/never (stored|kept)|deleted immediately|no one can see|nobody can see/i);
  });

  it("both say that redacted text goes to an AI service", () => {
    for (const f of trustFiles) expect(readFileSync(f, "utf8"), path.relative(root, f)).toMatch(/AI service/);
  });

  it("the privacy page covers what is sent, what is stored, the limits and the disclaimer", () => {
    const text = readFileSync(trustFiles[1], "utf8");
    for (const heading of ["What is sent", "What Unwafffle stores", "Limits you should know about", "What Unwafffle does not do", "How every point is checked"]) {
      expect(text, heading).toContain(heading);
    }
    expect(text).toMatch(/not legal advice/);
  });
});
