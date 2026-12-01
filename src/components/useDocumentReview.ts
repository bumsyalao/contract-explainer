"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { extractPagesInBrowser, BrowserReadError } from "@/lib/pdf/extract-browser";
import { ExtractError, type Page } from "@/lib/pdf/pages";
import { detect } from "@/lib/redact/redact";
import type { Suggestion } from "@/lib/redact/types";
import { checkFile } from "@/lib/ui/file-check";

/** The work in progress on the review screen. */
export type Review = { name: string; pages: Page[]; suggestions: Suggestion[]; selected: Set<string> };

export type ReadState =
  | { kind: "idle"; error: string | null }
  | { kind: "reading"; what: string }
  | { kind: "review"; review: Review };

/**
 * Reading a PDF on this device and finding what looks personal. Used by every tool that reads a
 * document. It has no network code: nothing here uploads anything.
 *
 * `begin` and `isCurrent` let a caller ignore a slow result if the person has started something else.
 */
export function useDocumentReview() {
  const [state, setState] = useState<ReadState>({ kind: "idle", error: null });
  const latest = useRef(0);

  // Next keeps the page you left hidden in the browser, with its state. For a document tool that
  // would keep the original text in memory after you walk away, so leaving the page clears it.
  useLayoutEffect(() => {
    const token = latest;
    return () => {
      token.current++;
      setState({ kind: "idle", error: null });
    };
  }, []);

  const begin = useCallback(() => ++latest.current, []);
  const isCurrent = useCallback((id: number) => id === latest.current, []);

  const reset = useCallback(() => {
    latest.current++;
    setState({ kind: "idle", error: null });
  }, []);

  const readFile = useCallback(async (file: File) => {
    const problem = checkFile(file);
    if (problem) {
      setState({ kind: "idle", error: problem });
      return;
    }
    const id = ++latest.current;
    setState({ kind: "reading", what: file.name });
    try {
      const pages = await extractPagesInBrowser(file);
      if (id !== latest.current) return;
      const suggestions = detect(pages);
      setState({ kind: "review", review: { name: file.name, pages, suggestions, selected: new Set(suggestions.map((s) => s.id)) } });
    } catch (err) {
      if (id !== latest.current) return;
      const known = err instanceof ExtractError || err instanceof BrowserReadError;
      setState({ kind: "idle", error: known ? err.message : "Something went wrong. Please try again." });
    }
  }, []);

  /** Load a made-up PDF from /public/samples and read it exactly like a chosen file. */
  const readExample = useCallback(
    async (path: string, name: string) => {
      try {
        const res = await fetch(path);
        if (!res.ok) throw new Error("not found");
        await readFile(new File([await res.blob()], name, { type: "application/pdf" }));
      } catch {
        setState({ kind: "idle", error: "Could not load the example. Please try again." });
      }
    },
    [readFile],
  );

  const setChoices = useCallback((next: { suggestions: Suggestion[]; selected: Set<string> }) => {
    setState((s) => (s.kind === "review" ? { kind: "review", review: { ...s.review, ...next } } : s));
  }, []);

  return { state, readFile, readExample, setChoices, reset, begin, isCurrent };
}
