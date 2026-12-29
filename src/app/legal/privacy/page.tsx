import { pageMetadata } from "@/lib/metadata";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const metadata = pageMetadata({
  title: "Privacy",
  description: "The privacy notice for Unwafffle. This page is being prepared.",
  path: "/legal/privacy",
});

export default function Page() {
  return <PlaceholderPage title="Privacy" />;
}
