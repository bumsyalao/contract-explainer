import { z } from "zod";
import { getBillingProvider, InvalidPlanError, type BillingProvider } from "./provider";
import { isPlanId } from "./plans";

const HEADERS = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 1024;

const BodySchema = z.object({ planId: z.string().min(1).max(40) });

function bad(message: string, status = 400): Response {
  return Response.json({ error: { code: "BAD_REQUEST", message } }, { status, headers: HEADERS });
}

/** Only an address on this site, or an https address, is ever sent to the browser as a place to go. */
export function isSafeRedirect(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//") ? true : /^https:\/\/[^\s]+$/.test(url);
}

/**
 * POST /api/checkout. Body: { planId }. Returns { status: "redirect", url } or
 * { status: "not_configured", message }. No card details are ever sent here.
 */
export async function handleCheckout(req: Request, getProvider: () => BillingProvider = () => getBillingProvider()): Promise<Response> {
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return bad("That request is too large.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return bad("Please send a plan as JSON.");
  }
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return bad("Please send a plan as JSON.");
  const { planId } = parsed.data;
  if (!isPlanId(planId)) return bad("That plan does not exist.", 404);

  try {
    const result = await getProvider().createCheckoutSession(planId);
    if (result.status === "redirect" && !isSafeRedirect(result.url)) {
      console.error("[billing] provider returned an unsafe redirect");
      return Response.json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } }, { status: 500, headers: HEADERS });
    }
    return Response.json(result, { headers: HEADERS });
  } catch (err) {
    if (err instanceof InvalidPlanError) return bad("That plan cannot be bought online.");
    console.error(`[billing] ${err instanceof Error ? err.name : "error"}`);
    return Response.json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } }, { status: 500, headers: HEADERS });
  }
}

/** GET /api/credits. Returns { status: "ok", credits } or { status: "not_configured", message }. */
export async function handleCredits(getProvider: () => BillingProvider = () => getBillingProvider()): Promise<Response> {
  try {
    return Response.json(await getProvider().getCreditBalance(), { headers: HEADERS });
  } catch (err) {
    console.error(`[billing] ${err instanceof Error ? err.name : "error"}`);
    return Response.json({ error: { code: "INTERNAL", message: "Something went wrong. Please try again." } }, { status: 500, headers: HEADERS });
  }
}
