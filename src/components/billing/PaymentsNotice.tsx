import { paymentsEnabled } from "@/lib/billing/config";

/** A line at the top of the money pages while payments are off. */
export function PaymentsNotice() {
  if (paymentsEnabled()) return null;
  return (
    <p className="notice" role="note">
      <strong>Payments open soon.</strong> You can see the plans now, but you cannot buy one yet.
    </p>
  );
}
