/**
 * Checks on a chosen file, shared by every tool that reads a PDF. This file has no network code,
 * so a tool that must never send anything can import it safely.
 */

/** Matches the server limit. Duplicated on purpose so server code stays out of the browser bundle. */
export const MAX_UPLOAD_MB = 4;

/** Checks we can do before reading, so people get an instant answer. */
export function checkFile(file: File): string | null {
  const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return "Please choose a PDF file.";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `That file is larger than ${MAX_UPLOAD_MB} MB. Try a smaller PDF.`;
  return null;
}
