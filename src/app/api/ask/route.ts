import { guardRequest } from "@/lib/abuse/guard";
import { handleAsk } from "@/lib/api/handlers";
import { createProvider, DEFAULT_PROVIDER } from "@/lib/llm";

export const maxDuration = 60;

export async function POST(request: Request) {
  const stopped = await guardRequest(request, "ask", { requireLive: true });
  if (stopped) return stopped;
  return handleAsk(request, () => createProvider(DEFAULT_PROVIDER));
}
