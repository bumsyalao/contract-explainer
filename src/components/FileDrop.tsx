"use client";

import { useId, useState } from "react";
import { pageLimit, uploadLimitMb } from "@/lib/ui/file-check";

type Props = {
  onFile: (file: File) => void;
  /** Extra words after the size limit, for example about scanned documents. */
  note?: string;
};

/** Choose a PDF or drop one here. Shared by every tool that reads a document. */
export function FileDrop({ onFile, note }: Props) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className={`drop${dragging ? " drop--over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <input
        id={inputId}
        className="drop__input"
        type="file"
        accept="application/pdf,.pdf"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <label htmlFor={inputId} className="btn btn--secondary">
        Choose a PDF
      </label>
      <p className="drop__hint">
        or drop one here. Text-based PDFs only, up to {pageLimit()} pages and {uploadLimitMb()} MB.{note ? ` ${note}` : ""}
      </p>
    </div>
  );
}
