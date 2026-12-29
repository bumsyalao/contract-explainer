import { pageMetadata } from "@/lib/metadata";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const metadata = pageMetadata({
  title: "Terms",
  description: "The terms for using Unwafffle. This page is being prepared.",
  path: "/legal/terms",
});

export default function Page() {
  return <PlaceholderPage title="Terms" />;
}
