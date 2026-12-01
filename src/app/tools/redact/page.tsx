import type { Metadata } from "next";
import { RedactTool } from "@/components/RedactTool";

export const metadata: Metadata = {
  title: "Redact personal details",
  description: "Find and replace names, numbers and addresses in a PDF. It runs on your device and nothing is sent anywhere.",
};

export default function Page() {
  return <RedactTool />;
}
