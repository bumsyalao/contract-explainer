import { connection } from "next/server";
import { handleCredits } from "@/lib/billing/handlers";

export async function GET() {
  // The balance will depend on who is asking, so this is never built ahead of time.
  await connection();
  return handleCredits();
}
