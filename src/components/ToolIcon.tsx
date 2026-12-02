import type { IconId } from "@/lib/tools/registry";

const PATHS: Record<IconId, React.ReactNode> = {
  explain: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4" />
      <path d="M9.5 12h6M9.5 15.5h6" />
      <path d="M9.5 9.5h2" strokeWidth="3" stroke="var(--marker)" />
    </>
  ),
  redact: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4" />
      <rect x="9" y="11" width="7" height="2.6" rx="0.6" fill="currentColor" stroke="none" />
      <path d="M9 16.5h5" />
    </>
  ),
  compare: (
    <>
      <path d="M4 5h6v14H4zM14 5h6v14h-6z" />
      <path d="M6.5 9h1.5M16.5 9h1.5M16.5 13h1.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  questions: (
    <>
      <path d="M5 5h14v10H11l-4 4v-4H5z" />
      <path d="M10.5 9a1.6,1.6 0 1,1 2.3,1.4c-.6.3-.8.7-.8,1.2" />
    </>
  ),
  clause: (
    <>
      <path d="M6 7h12M6 11h12M6 15h7" />
      <path d="M4 4v16" strokeWidth="2.5" stroke="var(--marker)" />
    </>
  ),
  summary: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
    </>
  ),
};

/** Simple inline icons, drawn for this site. They are decorative, so they are hidden from screen readers. */
export function ToolIcon({ id, size = 28 }: { id: IconId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[id]}
    </svg>
  );
}
