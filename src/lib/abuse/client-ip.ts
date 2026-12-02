/**
 * The address a request came from, for rate limits. Behind Cloudflare, `cf-connecting-ip` is set by
 * Cloudflare and cannot be forged by the visitor. On other hosts the first address in
 * `x-forwarded-for` (or `x-real-ip`) is the best we have. If none is there, everyone without an
 * address shares one bucket, which is the safe way round.
 */
export function getClientIp(headers: Headers): string {
  const cf = headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown";
}
