"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { showsFooter } from "@/lib/site";

/** Shows the footer everywhere except the tool pages (see showsFooter). The page HTML leaves it out too. */
export function FooterGate({ children }: { children: ReactNode }) {
  return showsFooter(usePathname()) ? <>{children}</> : null;
}
