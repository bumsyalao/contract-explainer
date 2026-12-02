/**
 * Per-address rate limits for the routes that cost money or time.
 *
 * Two layers, from strongest to weakest:
 *  1. On Cloudflare, the Workers Rate Limiting binding, which is shared by every copy of the Worker.
 *     (A rule in the Cloudflare dashboard in front of the Worker is better still. See the deploy guide.)
 *  2. A counter in memory, which only counts what one running copy sees. It is a best effort for
 *     local use and for hosts that run many short-lived copies.
 *
 * Nothing about the visitor is stored except an address and a count, for at most one window.
 */

export type RateDecision = { allowed: boolean; retryAfterSeconds: number };

export interface RateLimiter {
  check(key: string): Promise<RateDecision>;
}

/** The Workers Rate Limiting binding. `limit` is the allowed count, set in wrangler.jsonc. */
export type RateLimitBinding = { limit(options: { key: string }): Promise<{ success: boolean }> };

export class MemoryRateLimiter implements RateLimiter {
  private hits = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(
    private limit: number,
    private windowMs: number = 60_000,
    private now: () => number = Date.now,
  ) {}

  async check(key: string): Promise<RateDecision> {
    const t = this.now();
    this.sweep(t);
    const recent = (this.hits.get(key) ?? []).filter((x) => t - x < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + this.windowMs - t) / 1000)) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** Forget addresses that have been quiet for a whole window, so the map cannot grow without end. */
  private sweep(t: number) {
    if (t - this.lastSweep < this.windowMs) return;
    this.lastSweep = t;
    for (const [k, v] of this.hits) if (v.every((x) => t - x >= this.windowMs)) this.hits.delete(k);
  }
}

export class BindingRateLimiter implements RateLimiter {
  constructor(
    private binding: RateLimitBinding,
    private periodSeconds: number,
  ) {}

  async check(key: string): Promise<RateDecision> {
    const { success } = await this.binding.limit({ key });
    return success ? { allowed: true, retryAfterSeconds: 0 } : { allowed: false, retryAfterSeconds: this.periodSeconds };
  }
}

export type LimitedRoute = "analyze" | "ask" | "checkout";

/** Allowed calls a minute for each route, per address. Override with RATE_LIMIT_<ROUTE>_PER_MIN. */
export const DEFAULT_PER_MINUTE: Record<LimitedRoute, number> = { analyze: 3, ask: 15, checkout: 10 };

const BINDING_NAMES: Record<LimitedRoute, string> = { analyze: "ANALYZE_LIMITER", ask: "ASK_LIMITER", checkout: "CHECKOUT_LIMITER" };

export function perMinute(route: LimitedRoute, env: Record<string, string | undefined> = process.env): number {
  const raw = env[`RATE_LIMIT_${route.toUpperCase()}_PER_MIN`];
  const n = Number(raw);
  return raw !== undefined && raw.trim() !== "" && Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), 10_000) : DEFAULT_PER_MINUTE[route];
}

/** The Cloudflare bindings, if this code is running on a Worker. */
function cloudflareEnv(): Record<string, unknown> | undefined {
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] as { env?: Record<string, unknown> } | undefined;
  return ctx?.env;
}

const memory = new Map<LimitedRoute, MemoryRateLimiter>();

/** The strongest limiter available for a route. The binding's own limit and period come from wrangler.jsonc. */
export function getRateLimiter(route: LimitedRoute, env: Record<string, string | undefined> = process.env): RateLimiter {
  const binding = cloudflareEnv()?.[BINDING_NAMES[route]] as RateLimitBinding | undefined;
  if (binding && typeof binding.limit === "function") return new BindingRateLimiter(binding, 60);
  let m = memory.get(route);
  if (!m) {
    m = new MemoryRateLimiter(perMinute(route, env));
    memory.set(route, m);
  }
  return m;
}

/** For tests: forget the in-memory counters. */
export function resetMemoryLimiters() {
  memory.clear();
}
