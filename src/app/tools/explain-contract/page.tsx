import type { Metadata } from "next";
import { ContractTool } from "@/components/ContractTool";
import { isLiveEnabled } from "@/lib/api/live";
import { paymentsEnabled } from "@/lib/billing/config";

export const metadata: Metadata = {
  title: "Explain a contract",
  description: "Key terms and risky clauses in plain language, each with the exact quote and the page it came from. Explains and flags. Not legal advice.",
};

export default function Page() {
  return <ContractTool liveEnabled={isLiveEnabled()} paymentsEnabled={paymentsEnabled()} />;
}
