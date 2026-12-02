/**
 * Cloudflare Turnstile: a check that a person, not a script, is starting an analysis.
 *
 * It is on when TURNSTILE_SECRET_KEY is set. The browser gets a token from the widget and sends it in
 * the x-turnstile-token header. We ask Cloudflare whether the token is genuine. If Cloudflare cannot
 * be reached, the answer is no: failing open would let a script through whenever the check broke.
 */

export const TURNSTILE_HEADER = "x-turnstile-token";
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type Env = Record<string, string | undefined>;

export const turnstileConfigured = (env: Env = process.env) => Boolean(env.TURNSTILE_SECRET_KEY?.trim());

/** The public site key the widget needs. Read on the server at request time and passed to the page. */
export const turnstileSiteKey = (env: Env = process.env) => env.TURNSTILE_SITE_KEY?.trim() || null;

export type TurnstileResult = "ok" | "skipped" | "failed";

export async function verifyTurnstile(
  token: string | null,
  ip: string,
  env: Env = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileResult> {
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return "skipped";
  if (!token || token.length > 4096) return "failed";

  const body = new URLSearchParams({ secret, response: token });
  if (ip !== "unknown") body.set("remoteip", ip);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetchImpl(VERIFY_URL, { method: "POST", body, signal: controller.signal });
    if (!res.ok) return "failed";
    const data = (await res.json()) as { success?: boolean };
    return data.success === true ? "ok" : "failed";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}
