/**
 * Checks on a chosen file, shared by every tool that reads a PDF. This file has no network code,
 * so a tool that must never send anything can import it safely.
 */
import { publicLimits } from "@/lib/limits";

/** The largest PDF the browser will read, in MB. Set with NEXT_PUBLIC_MAX_UPLOAD_MB when the site is built. */
export const uploadLimitMb = () => publicLimits().maxUploadMb;

/** The most pages the browser will read. Set with NEXT_PUBLIC_MAX_PAGES when the site is built. */
export const pageLimit = () => publicLimits().maxPages;

/** Checks we can do before reading, so people get an instant answer. */
export function checkFile(file: File): string | null {
  const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return "Please choose a PDF file.";
  const max = uploadLimitMb();
  if (file.size > max * 1024 * 1024) return `That file is larger than ${max} MB. Try a smaller PDF.`;
  return null;
}
