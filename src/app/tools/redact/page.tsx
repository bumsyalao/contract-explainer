import { pageMetadata } from "@/lib/metadata";
import { RedactTool } from "@/components/RedactTool";

export const metadata = pageMetadata({
  title: "Redact personal details",
  description: "Find and replace names, numbers and addresses in a PDF. It runs on your device and nothing is sent anywhere.",
  path: "/tools/redact",
});

export default function Page() {
  return <RedactTool />;
}
