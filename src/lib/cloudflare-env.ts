/** The Cloudflare bindings, if this code is running on a Worker. Undefined on a laptop, in tests and on other hosts. */
export function cloudflareEnv(): Record<string, unknown> | undefined {
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as { env?: Record<string, unknown> } | undefined;
  return ctx?.env;
}
