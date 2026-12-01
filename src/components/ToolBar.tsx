import type { ReactNode } from "react";

/** The slim bar under the site header on a tool page: the tool's name, the file, and any action. */
export function ToolBar({ title, file, note, children }: { title: string; file?: string; note?: string; children?: ReactNode }) {
  return (
    <div className="bar">
      <span className="bar__name">{title}</span>
      {file && (
        <span className="bar__file" title={file}>
          {file}
        </span>
      )}
      {note && <span className="bar__note">{note}</span>}
      {children}
    </div>
  );
}
