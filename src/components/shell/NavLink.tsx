"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A header link that marks the current page for screen readers and sighted users. */
export function NavLink({ href, children, className = "nav-link" }: { href: string; children: React.ReactNode; className?: string }) {
  const current = usePathname() === href;
  return (
    <Link href={href} className={className} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}
