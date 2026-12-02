import { guardRequest } from "@/lib/abuse/guard";
import { handleAnalyzeText } from "@/lib/api/handlers";
import { createProvider, DEFAULT_PROVIDER } from "@/lib/llm";

export const maxDuration = 60;

export async function POST(request: Request) {
  // Kill switch, per-address limit and the "are you a person" check come before anything is read.
  const stopped = await guardRequest(request, "analyze", { requireLive: true, turnstile: true });
  if (stopped) return stopped;
  return handleAnalyzeText(request, () => createProvider(DEFAULT_PROVIDER));
}
