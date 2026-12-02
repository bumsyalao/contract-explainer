import type { Metadata } from "next";
import { ContractTool } from "@/components/ContractTool";
import { isLiveEnabled } from "@/lib/api/live";
import { turnstileConfigured, turnstileSiteKey } from "@/lib/abuse/turnstile";
import { paymentsEnabled } from "@/lib/billing/config";

export const metadata: Metadata = {
  title: "Explain a contract",
  description: "Key terms and risky clauses in plain language, each with the exact quote and the page it came from. Explains and flags. Not legal advice.",
};

// Read the switches on every visit, not when the site is built, so the kill switch and the human
// check settings take effect without a new deploy.
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <ContractTool
      liveEnabled={isLiveEnabled()}
      paymentsEnabled={paymentsEnabled()}
      humanCheck={{ required: turnstileConfigured(), siteKey: turnstileSiteKey() }}
    />
  );
}
