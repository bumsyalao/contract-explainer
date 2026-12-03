/**
 * Size limits, set from the environment so a paid AI plan can lift the free-tier ones without a
 * code change.
 *
 *   MAX_DOCUMENT_TOKENS  how much text one analysis may carry (rough tokens, 4 characters each). Default 2000, which is
 *                        only about 2 to 3 real contract pages. This is the limit that controls cost. 36000 fits 30 dense pages.
 *   MAX_PAGES            most pages one document may have. Default 40.
 *   MAX_UPLOAD_MB        largest PDF the browser will read. Default 4.
 *   MAX_QUESTIONS        most follow-up questions one analysed document may be asked. Default 5. The server counts them.
 *
 * The first two are enforced on the server and read at request time. The browser also checks pages,
 * file size and the question count early, so it reads NEXT_PUBLIC_MAX_PAGES, NEXT_PUBLIC_MAX_UPLOAD_MB
 * and NEXT_PUBLIC_MAX_QUESTIONS, which are fixed when the site is built. When raising a limit, set both
 * the server and the public variable. The server enforces the question count with the spending ledger
 * (src/lib/spend, DECISIONS.md D30) and tells the browser how many are left. Only the saved sample, which has no
 * ticket, is counted in the browser.
 * Every value is clamped to a ceiling so a typo cannot remove the protection.
 */

export type Limits = {
  maxDocumentTokens: number;
  maxPages: number;
  maxUploadMb: number;
  maxQuestions: number;
};

export const DEFAULT_LIMITS: Limits = { maxDocumentTokens: 2000, maxPages: 40, maxUploadMb: 4, maxQuestions: 5 };
export const LIMIT_CEILINGS: Limits = { maxDocumentTokens: 60_000, maxPages: 300, maxUploadMb: 50, maxQuestions: 50 };

type Env = Record<string, string | undefined>;

function whole(value: string | undefined, fallback: number, ceiling: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), ceiling);
}

/** The limits the server enforces. */
export function getLimits(env: Env = process.env): Limits {
  return {
    maxDocumentTokens: whole(env.MAX_DOCUMENT_TOKENS, DEFAULT_LIMITS.maxDocumentTokens, LIMIT_CEILINGS.maxDocumentTokens),
    maxPages: whole(env.MAX_PAGES ?? env.NEXT_PUBLIC_MAX_PAGES, DEFAULT_LIMITS.maxPages, LIMIT_CEILINGS.maxPages),
    maxUploadMb: whole(env.MAX_UPLOAD_MB ?? env.NEXT_PUBLIC_MAX_UPLOAD_MB, DEFAULT_LIMITS.maxUploadMb, LIMIT_CEILINGS.maxUploadMb),
    maxQuestions: whole(env.MAX_QUESTIONS ?? env.NEXT_PUBLIC_MAX_QUESTIONS, DEFAULT_LIMITS.maxQuestions, LIMIT_CEILINGS.maxQuestions),
  };
}

/**
 * The limits the browser checks early. The references are written out in full so Next can put the
 * values into the browser code when the site is built.
 */
export function publicLimits(): Pick<Limits, "maxPages" | "maxUploadMb" | "maxQuestions"> {
  return getLimits({
    NEXT_PUBLIC_MAX_PAGES: process.env.NEXT_PUBLIC_MAX_PAGES,
    NEXT_PUBLIC_MAX_UPLOAD_MB: process.env.NEXT_PUBLIC_MAX_UPLOAD_MB,
    NEXT_PUBLIC_MAX_QUESTIONS: process.env.NEXT_PUBLIC_MAX_QUESTIONS,
  });
}

/** How many questions are left for one document. Never negative. */
export function questionsLeft(max: number, used: number): number {
  return Math.max(0, max - used);
}

/** About 285 tokens a page, which is how the default of 2000 became "about 7 pages". */
export function approxPages(tokens: number): number {
  return Math.max(1, Math.round(tokens / 285));
}

/** How big a request body may be, scaled to the document limit but never below the old fixed size. */
export function maxBodyBytes(limits: Limits): number {
  return Math.min(Math.max(512 * 1024, limits.maxDocumentTokens * 12), 8 * 1024 * 1024);
}

/** How many clauses a question request may carry. */
export function maxClauses(limits: Limits): number {
  return Math.min(Math.max(300, limits.maxPages * 8), 2400);
}
