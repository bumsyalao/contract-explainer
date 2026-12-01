"use client";

import { useState } from "react";
import type { PlanId } from "@/lib/billing/plans";
import type { CheckoutResult } from "@/lib/billing/types";

type State = { kind: "idle" } | { kind: "working" } | { kind: "message"; text: string } | { kind: "error"; text: string };

/**
 * "Continue to secure payment". It asks our server to start a checkout and goes where it is told.
 * There are no card fields here: the card is entered on the payment provider's own page.
 */
export function CheckoutButton({ planId }: { planId: PlanId }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function start() {
    setState({ kind: "working" });
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ planId }) });
      const data = (await res.json()) as CheckoutResult | { error?: { message?: string } };
      if (!res.ok) {
        setState({ kind: "error", text: ("error" in data && data.error?.message) || "Something went wrong. Please try again." });
        return;
      }
      if ("status" in data && data.status === "redirect") {
        window.location.assign(data.url);
        return;
      }
      setState({ kind: "message", text: "status" in data && data.status === "not_configured" ? data.message : "Payments open soon." });
    } catch {
      setState({ kind: "error", text: "Could not reach the server. Check your connection and try again." });
    }
  }

  return (
    <div>
      <button type="button" className="btn btn--primary" onClick={start} disabled={state.kind === "working"}>
        Continue to secure payment
      </button>
      <div className="checkout__state" role="status" aria-live="polite">
        {state.kind === "working" && <p>One moment.</p>}
        {state.kind === "message" && (
          <p className="notice">
            <strong>{state.text}</strong> Nothing was charged.
          </p>
        )}
        {state.kind === "error" && <p className="alert">{state.text}</p>}
      </div>
    </div>
  );
}
