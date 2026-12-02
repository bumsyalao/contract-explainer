"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** "Sign in" for now says that accounts are coming. Nothing is collected here. */
export function SignInNote() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpenOn(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onDown = (e: MouseEvent) => root.current && !root.current.contains(e.target as Node) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <div className="menu" ref={root}>
      <button type="button" className="nav-link nav-link--button" aria-expanded={open} aria-controls={id} onClick={() => setOpenOn(open ? null : pathname)}>
        Sign in
      </button>
      {open && (
        <div className="menu__panel menu__panel--note" id={id} role="status">
          <p>
            <strong>Accounts are coming soon.</strong> Until then you can use the free tools without signing in.
          </p>
        </div>
      )}
    </div>
  );
}
