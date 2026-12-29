import { pageMetadata } from "@/lib/metadata";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { DISCLAIMER } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Disclaimer",
  description: "Unwafffle explains documents in plain language. It is not legal advice.",
  path: "/legal/disclaimer",
});

export default function Page() {
  return (
    <PlaceholderPage title="Disclaimer">
      <p>{DISCLAIMER}</p>
      <p>It does not tell you whether to sign, and it does not replace advice from a qualified professional.</p>
    </PlaceholderPage>
  );
}
