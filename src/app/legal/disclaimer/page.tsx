import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { DISCLAIMER } from "@/lib/site";

export const metadata: Metadata = { title: "Disclaimer" };

export default function Page() {
  return (
    <PlaceholderPage title="Disclaimer">
      <p>{DISCLAIMER}</p>
      <p>It does not tell you whether to sign, and it does not replace advice from a qualified professional.</p>
    </PlaceholderPage>
  );
}
