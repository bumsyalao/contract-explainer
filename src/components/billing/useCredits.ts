"use client";

import { useEffect, useState } from "react";
import type { CreditBalance } from "@/lib/billing/types";

/** The credit balance, or null while unknown. Does nothing, and makes no request, when payments are off. */
export function useCredits(enabled: boolean): CreditBalance | null {
  const [balance, setBalance] = useState<CreditBalance | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/credits");
        if (!res.ok) return;
        const data = (await res.json()) as CreditBalance;
        if (!cancelled) setBalance(data);
      } catch {
        /* an unknown balance never blocks anyone */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return enabled ? balance : null;
}
