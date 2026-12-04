import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const directives = (csp: string) => Object.fromEntries(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

describe("content security policy", () => {
  const prod = directives(contentSecurityPolicy());

  it("blocks framing, plugins and a changed base address, and keeps forms on this site", () => {
    expect(prod["frame-ancestors"]).toEqual(["'none'"]);
    expect(prod["object-src"]).toEqual(["'none'"]);
    expect(prod["base-uri"]).toEqual(["'self'"]);
    expect(prod["form-action"]).toEqual(["'self'"]);
    expect(prod["default-src"]).toEqual(["'self'"]);
  });

  it("allows Cloudflare's check and nothing else from outside, with no wildcards or plain http", () => {
    const text = contentSecurityPolicy();
    const hosts = text.match(/https?:\/\/[^\s;]+/g) ?? [];
    expect(new Set(hosts)).toEqual(new Set(["https://challenges.cloudflare.com"]));
    expect(text).not.toMatch(/\*|http:/);
  });

  it("never allows eval in production, only in development", () => {
    expect(contentSecurityPolicy()).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ dev: true })).toContain("unsafe-eval");
    expect(contentSecurityPolicy()).not.toMatch(/ws:/);
  });

  it("allows video from this site only, for the home page demo", () => {
    expect(prod["media-src"]).toEqual(["'self'"]);
  });

  it("lets the PDF reader use a worker made in the browser", () => {
    expect(prod["worker-src"]).toEqual(["'self'", "blob:"]);
  });
});

describe("security headers", () => {
  const h = Object.fromEntries(securityHeaders().map((x) => [x.key, x.value]));

  it("sends the standard set", () => {
    expect(Object.keys(h)).toEqual(["Content-Security-Policy", "X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]);
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("switches off camera, microphone and location", () => {
    for (const f of ["camera=()", "microphone=()", "geolocation=()"]) expect(h["Permissions-Policy"]).toContain(f);
  });
});

describe("the page code never renders raw HTML or loads outside scripts", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const f = path.join(dir, n);
      return statSync(f).isDirectory() ? files(f) : /\.(tsx?|jsx?)$/.test(n) && !/\.test\./.test(n) ? [f] : [];
    });
  const src = files(path.join(process.cwd(), "src"));

  it("has no dangerouslySetInnerHTML, eval or document.write", () => {
    for (const f of src) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/dangerouslySetInnerHTML|\beval\(|new Function\(|document\.write/);
    }
  });

  it("loads scripts only from the Turnstile widget", () => {
    const offenders = src.filter((f) => /createElement\("script"\)|<Script\b|<script\b/.test(readFileSync(f, "utf8"))).map((f) => path.relative(process.cwd(), f));
    expect(offenders).toEqual(["src/components/TurnstileWidget.tsx"]);
  });
});
