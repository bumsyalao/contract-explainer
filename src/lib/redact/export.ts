import type { Page } from "@/lib/pdf/pages";

/** The redacted pages as one plain text file, with a marker line before each page. */
export function toPlainText(pages: Page[]): string {
  return pages.map((p) => `--- Page ${p.page} ---\n\n${p.text}`).join("\n\n");
}

/** A safe file name for the download, such as "lease-redacted.txt". */
export function downloadName(original: string): string {
  const base = original.replace(/\.pdf$/i, "").replace(/[\\/:*?"<>|]+/g, "").trim();
  return `${base || "document"}-redacted.txt`;
}
