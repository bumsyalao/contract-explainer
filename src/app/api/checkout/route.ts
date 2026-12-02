import { guardRequest } from "@/lib/abuse/guard";
import { handleCheckout } from "@/lib/billing/handlers";

export async function POST(request: Request) {
  const stopped = await guardRequest(request, "checkout");
  if (stopped) return stopped;
  return handleCheckout(request);
}
