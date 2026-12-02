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

  it("mentions legal advice only as a disclaimer", () => {
    for (const f of copyFiles) {
      const hits = readFileSync(f, "utf8").match(/.{0,12}legal advice/gi) ?? [];
      for (const h of hits) expect(h.toLowerCase(), `${path.relative(root, f)}: ${h}`).toMatch(/not legal advice|is not legal advice/);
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
