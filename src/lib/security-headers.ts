/**
 * Security headers for every page. Kept in one place so they can be tested and so the deploy guide
 * can point at them.
 *
 * The one deliberate weakness: script-src allows 'unsafe-inline', because Next puts small inline
 * scripts in each page and a strict nonce policy would force every page to be built on each request.
 * What makes up for it: nothing here renders user-supplied HTML (a test checks that), and every other
 * directive is tight. See DECISIONS.md, D23.
 */

export type Header = { key: string; value: string };

export function contentSecurityPolicy({ dev = false }: { dev?: boolean } = {}): string {
  const turnstile = "https://challenges.cloudflare.com";
  return [
    "default-src 'self'",
    // The Next dev server needs eval for its error overlay. Production never gets it.
    `script-src 'self' 'unsafe-inline' ${turnstile}${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    // The home page demo video, served from this site and nowhere else.
    "media-src 'self'",
    "font-src 'self'",
    `connect-src 'self' ${turnstile}${dev ? " ws: wss:" : ""}`,
    `frame-src ${turnstile}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders({ dev = false }: { dev?: boolean } = {}): Header[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy({ dev }) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    // Browsers ignore this over plain http, so it is harmless on a laptop. No preload and no subdomains: those are for the owner to decide.
    { key: "Strict-Transport-Security", value: "max-age=31536000" },
  ];
}
