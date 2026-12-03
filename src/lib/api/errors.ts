import { DocumentTooLongError } from "@/lib/analysis/analyze";
import { InvalidModelOutputError } from "@/lib/analysis/call";
import { InvalidJsonError, ProviderError, RateLimitError } from "@/lib/llm/types";
import { ExtractError } from "@/lib/pdf/extract";
import { QuestionError } from "@/lib/qa/answer";
import { LedgerUnavailableError } from "@/lib/spend/ledger";

export type ApiErrorCode =
  | "FILE_TOO_LARGE"
  | "TOO_MANY_PAGES"
  | "NOT_A_PDF"
  | "SCANNED_PDF"
  | "DOCUMENT_TOO_LONG"
  | "BAD_REQUEST"
  | "BAD_QUESTION"
  | "RATE_LIMITED"
  | "HUMAN_CHECK_FAILED"
  | "LIVE_DISABLED"
  | "BUDGET_REACHED"
  | "LEDGER_UNAVAILABLE"
  | "TICKET_INVALID"
  | "QUESTION_LIMIT"
  | "MODEL_OUTPUT_INVALID"
  | "MODEL_UNAVAILABLE"
  | "INTERNAL";

export type ApiErrorBody = {
  error: { code: ApiErrorCode; message: string; retryAfterSeconds?: number };
};

export class LiveDisabledError extends Error {
  constructor() {
    super("Live analysis is switched off on this demo.");
    this.name = "LiveDisabledError";
  }
}

/** Our own per-address limit, not the AI provider's. */
export class TooManyRequestsError extends Error {
  constructor(public retryAfterSeconds: number) {
    super("Too many requests from this address.");
    this.name = "TooManyRequestsError";
  }
}

/** The "are you a person" check failed or was missing. */
export class HumanCheckError extends Error {
  constructor() {
    super("The human check failed.");
    this.name = "HumanCheckError";
  }
}

/** The daily or monthly AI spending ceiling has been reached. */
export class BudgetReachedError extends Error {
  constructor(public scope: "day" | "month") {
    super(`The ${scope} spending ceiling has been reached.`);
    this.name = "BudgetReachedError";
  }
}

/** A question came without a valid ticket for the document, or the document has used up its questions. */
export class TicketError extends Error {
  constructor(public reason: "unknown" | "none_left" | "too_big") {
    super(`Question refused: ${reason}.`);
    this.name = "TicketError";
  }
}

export class BadRequestError extends Error {
  constructor(
    message: string,
    public code: "BAD_REQUEST" | "FILE_TOO_LARGE" = "BAD_REQUEST",
  ) {
    super(message);
    this.name = "BadRequestError";
  }
}

/**
 * Turn any error into a safe, friendly response. Messages here are written by us:
 * we never forward an upstream message, because those can echo the contract.
 */
export function toApiError(err: unknown): { status: number; body: ApiErrorBody } {
  const make = (status: number, code: ApiErrorCode, message: string, retryAfterSeconds?: number) => ({
    status,
    body: { error: { code, message, ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}) } },
  });

  if (err instanceof LiveDisabledError) {
    return make(503, "LIVE_DISABLED", "Live analysis is switched off on this demo. Try the sample contract instead.");
  }
  if (err instanceof BudgetReachedError) {
    return make(
      503,
      "BUDGET_REACHED",
      err.scope === "day"
        ? "Unwafffle has used up its AI budget for today. It starts again at midnight UTC. The sample contract still works."
        : "Unwafffle has used up its AI budget for this month. It starts again on the 1st (UTC). The sample contract still works.",
    );
  }
  if (err instanceof LedgerUnavailableError) {
    return make(503, "LEDGER_UNAVAILABLE", "Analysis is paused for a moment while we check our usage limits. Please try again shortly.");
  }
  if (err instanceof TicketError) {
    if (err.reason === "none_left") return make(429, "QUESTION_LIMIT", "You have used all the questions for this document. Analyse it again to ask more.");
    if (err.reason === "too_big") return make(400, "BAD_REQUEST", "That request does not match the document that was analysed.");
    return make(403, "TICKET_INVALID", "This document's session has ended, so it cannot take more questions. Analyse it again to ask more.");
  }
  if (err instanceof TooManyRequestsError) {
    return make(429, "RATE_LIMITED", `You are going a little fast. Please wait about ${err.retryAfterSeconds} seconds and try again.`, err.retryAfterSeconds);
  }
  if (err instanceof HumanCheckError) {
    return make(403, "HUMAN_CHECK_FAILED", "We could not confirm that you are a person. Please try again.");
  }
  if (err instanceof BadRequestError) return make(err.code === "FILE_TOO_LARGE" ? 413 : 400, err.code, err.message);
  if (err instanceof ExtractError) {
    const map = {
      TOO_LARGE: [413, "FILE_TOO_LARGE"],
      TOO_MANY_PAGES: [422, "TOO_MANY_PAGES"],
      NOT_A_PDF: [422, "NOT_A_PDF"],
      SCANNED_PDF: [422, "SCANNED_PDF"],
      EMPTY: [422, "NOT_A_PDF"],
    } as const;
    const [status, code] = map[err.code];
    return make(status, code, err.message);
  }
  if (err instanceof DocumentTooLongError) return make(413, "DOCUMENT_TOO_LONG", err.message);
  if (err instanceof QuestionError) return make(400, "BAD_QUESTION", err.message);
  if (err instanceof RateLimitError) {
    const secs = err.retryAfterMs !== undefined ? Math.max(1, Math.ceil(err.retryAfterMs / 1000)) : undefined;
    const message =
      secs === undefined
        ? "The free AI model is busy. Please try again in a minute."
        : secs <= 120
          ? `The free AI model is busy. Please try again in about ${secs} seconds.`
          : "The free AI model has hit its daily limit. Please try again later, or use the sample contract.";
    return make(429, "RATE_LIMITED", message, secs);
  }
  if (err instanceof InvalidModelOutputError || err instanceof InvalidJsonError) {
    return make(502, "MODEL_OUTPUT_INVALID", "The AI model gave an answer we could not use. Please try again.");
  }
  if (err instanceof ProviderError) {
    if (err.status === 413) return make(413, "DOCUMENT_TOO_LONG", err.message);
    return make(502, "MODEL_UNAVAILABLE", "The AI model could not be reached right now. Please try again.");
  }
  return make(500, "INTERNAL", "Something went wrong on our side. Please try again.");
}

/** Safe to log: names and codes only, never messages or contract text. */
export function describeForLog(err: unknown): string {
  if (err instanceof ExtractError) return `ExtractError:${err.code}`;
  if (err instanceof ProviderError) return `ProviderError:${err.status ?? "none"}`;
  return err instanceof Error ? err.name : "UnknownError";
}
