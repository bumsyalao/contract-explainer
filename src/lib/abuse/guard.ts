import { describeForLog, HumanCheckError, LiveDisabledError, toApiError, TooManyRequestsError } from "@/lib/api/errors";
import { isLiveEnabled } from "@/lib/api/live";
import { getClientIp } from "./client-ip";
import { getRateLimiter, type LimitedRoute, type RateLimiter } from "./rate-limit";
import { TURNSTILE_HEADER, verifyTurnstile, type TurnstileResult } from "./turnstile";

type Options = {
  /** Check the "are you a person" token. Only for starting an analysis. */
  turnstile?: boolean;
  /** Turn away requests when live analysis is switched off. */
  requireLive?: boolean;
};

type Deps = {
  limiter?: RateLimiter;
  verify?: (token: string | null, ip: string) => Promise<TurnstileResult>;
  live?: () => boolean;
};

/**
 * Runs before a costly route. Returns a response to send back if the request must stop, or null if it
 * may go on. The order is: kill switch, per-address limit, human check. The body is never read here.
 */
export async function guardRequest(req: Request, route: LimitedRoute, opts: Options = {}, deps: Deps = {}): Promise<Response | null> {
  const fail = (err: unknown) => {
    const { status, body } = toApiError(err);
    console.error(`[guard] ${describeForLog(err)}`);
    const headers: Record<string, string> = { "Cache-Control": "no-store" };
    if (status === 429 && body.error.retryAfterSeconds) headers["Retry-After"] = String(body.error.retryAfterSeconds);
    return Response.json(body, { status, headers });
  };

  if (opts.requireLive && !(deps.live ?? isLiveEnabled)()) return fail(new LiveDisabledError());

  const ip = getClientIp(req.headers);
  const decision = await (deps.limiter ?? getRateLimiter(route)).check(ip);
  if (!decision.allowed) return fail(new TooManyRequestsError(decision.retryAfterSeconds));

  if (opts.turnstile) {
    const verify = deps.verify ?? ((token, addr) => verifyTurnstile(token, addr));
    const result = await verify(req.headers.get(TURNSTILE_HEADER), ip);
    if (result === "failed") return fail(new HumanCheckError());
  }
  return null;
}
