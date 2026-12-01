import { handleCheckout } from "@/lib/billing/handlers";

export async function POST(request: Request) {
  return handleCheckout(request);
}
