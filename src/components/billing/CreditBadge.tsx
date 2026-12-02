"use client";

import Link from "next/link";
import { useCredits } from "./useCredits";

/**
 * Where the credit balance shows in the header. The header renders this only when payments are on.
 * It shows nothing until a balance is known, so with no accounts yet it stays out of the way.
 */
export function CreditBadge() {
  const balance = useCredits(true);
  if (balance?.status !== "ok") return null;
  return (
    <Link href="/pricing" className="credit-badge" aria-label={`${balance.credits} ${balance.credits === 1 ? "analysis" : "analyses"} left`}>
      {balance.credits} {balance.credits === 1 ? "credit" : "credits"}
    </Link>
  );
}
