import { z } from "zod";
import { getLimits, maxBodyBytes, maxClauses, type Limits } from "@/lib/limits";
import type { LlmProvider } from "@/lib/llm/types";
import { answerQuestion, validateQuestion } from "@/lib/qa/answer";
import { isVerdictQuestion } from "@/lib/qa/verdict";
import { MAX_QUESTION_CHARS } from "@/lib/qa/prompts";
import { analyzeText } from "@/lib/pipeline/analyze-document";
import { assertReadablePages } from "@/lib/pdf/pages";
import { costMicros, estimateAnalysisMicros, estimateQuestionMicros } from "@/lib/spend/cost";
import { getLedger, LedgerUnavailableError, type Ledger } from "@/lib/spend/ledger";
import { quietly, reserveOrStop, sameClauses, wasNotBilled } from "@/lib/spend/guard";
import { BadRequestError, describeForLog, LiveDisabledError, TicketError, toApiError } from "./errors";
import { isLiveEnabled } from "./live";
import { SAMPLE_CACHE } from "./sample";

const JSON_HEADERS = { "Cache-Control": "no-store" };

function errorResponse(err: unknown): Response {
  const { status, body } = toApiError(err);
  // Names and codes only. Never log messages or contract text.
  console.error(`[api] ${describeForLog(err)}`);
  return Response.json(body, { status, headers: JSON_HEADERS });
}

/** The browser sends the clauses back with each question, because the server keeps no copy of the document. */
const askBodySchema = (limits: Limits) =>
  z.object({
    question: z.string(),
    /** Proves the document was analysed here, and counts its questions. Not needed for the saved sample. */
    ticket: z.string().max(64).optional(),
    clauses: z
      .array(
        z.object({
          id: z.string().min(1).max(40),
          page: z.number().int().min(1).max(limits.maxPages),
          start: z.number().int().min(0),
          end: z.number().int().min(0),
          text: z.string().min(1).max(20_000),
        }),
      )
      .min(1)
      .max(maxClauses(limits)),
  });

export async function handleAsk(
  req: Request,
  getProvider: () => LlmProvider,
  live: () => boolean = isLiveEnabled,
  ledger: () => Ledger = getLedger,
): Promise<Response> {
  try {
    if (!live()) throw new LiveDisabledError();
    const limits = getLimits();
    const maxBytes = maxBodyBytes(limits);
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > maxBytes) throw new BadRequestError("That request is too large.");
    const text = await req.text();
    if (text.length > maxBytes) throw new BadRequestError("That request is too large.");

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new BadRequestError("Please send a question and the document clauses as JSON.");
    }
    const parsed = askBodySchema(limits).safeParse(json);
    if (!parsed.success) throw new BadRequestError("Please send a question and the document clauses as JSON.");
    if (parsed.data.question.length > MAX_QUESTION_CHARS * 4) {
      // Cheap early guard. answerQuestion applies the exact limit.
      throw new BadRequestError(`Please keep the question under ${MAX_QUESTION_CHARS} characters.`);
    }

    // Decline a verdict question before anything else, so it needs no model, no key and no quota.
    const question = validateQuestion(parsed.data.question);
    if (isVerdictQuestion(question)) {
      return Response.json({ status: "declined", reason: "overall_verdict" }, { headers: JSON_HEADERS });
    }

    const { clauses } = parsed.data;
    const provider = getProvider();
    const chars = clauses.reduce((n, c) => n + c.text.length, 0);
    const book = ledger();

    // A question about a document needs the ticket its analysis was given, and uses up one of the document's questions.
    // The saved sample is public and tiny, so it needs none.
    let ticket: string | null = null;
    let questionsLeft: number | undefined;
    if (!sameClauses(clauses, SAMPLE_CACHE.analysis.clauses)) {
      if (!parsed.data.ticket) throw new TicketError("unknown");
      const taken = await book.takeQuestion(parsed.data.ticket, chars);
      if (!taken.ok) throw new TicketError(taken.reason);
      ticket = parsed.data.ticket;
      questionsLeft = taken.questionsLeft;
    }
    const giveBackQuestion = async () => {
      if (ticket === null) return;
      await quietly(() => book.giveBackQuestion(ticket!));
      if (questionsLeft !== undefined) questionsLeft += 1;
    };

    const estimate = estimateQuestionMicros(provider.model, chars);
    try {
      await reserveOrStop(book, estimate);
    } catch (err) {
      await giveBackQuestion();
      throw err;
    }

    let result;
    try {
      result = await answerQuestion(provider, clauses, question);
    } catch (err) {
      if (wasNotBilled(err)) {
        await quietly(() => book.adjust(-estimate));
        await giveBackQuestion();
      }
      throw err;
    }
    if (result.stats) {
      await quietly(() => book.adjust(costMicros(provider.model, result.stats!.inputTokens, result.stats!.outputTokens) - estimate));
    } else {
      // No model call was made, so nothing was spent and the question does not count.
      await quietly(() => book.adjust(-estimate));
      await giveBackQuestion();
    }
    // Do not send token stats to the browser.
    const { stats: _stats, ...publicResult } = result;
    void _stats;
    return Response.json(questionsLeft === undefined ? publicResult : { ...publicResult, questionsLeft }, { headers: JSON_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * Text pages, already redacted in the browser. The original PDF never reaches the server on
 * this path. Pages must be numbered 1, 2, 3 and so on, and are trimmed here so the pages we
 * analyse are exactly the pages we send back.
 */
const analyzeTextBodySchema = (limits: Limits) =>
  z.object({
    pages: z
      .array(z.object({ page: z.number().int().min(1).max(limits.maxPages), text: z.string().max(60_000) }))
      .min(1)
      .max(limits.maxPages),
  });

export async function handleAnalyzeText(
  req: Request,
  getProvider: () => LlmProvider,
  live: () => boolean = isLiveEnabled,
  ledger: () => Ledger = getLedger,
): Promise<Response> {
  try {
    if (!live()) throw new LiveDisabledError();
    const limits = getLimits();
    const maxBytes = maxBodyBytes(limits);
    const declared = Number(req.headers.get("content-length") ?? "0");
    if (declared > maxBytes) throw new BadRequestError("That text is too large.");
    const raw = await req.text();
    if (raw.length > maxBytes) throw new BadRequestError("That text is too large.");

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new BadRequestError("Please send the document pages as JSON.");
    }
    const parsed = analyzeTextBodySchema(limits).safeParse(json);
    if (!parsed.success) throw new BadRequestError("Please send the document pages as JSON.");

    const pages = parsed.data.pages.map((p) => ({ page: p.page, text: p.text.trim() }));
    if (pages.some((p, i) => p.page !== i + 1)) throw new BadRequestError("Pages must be numbered 1, 2, 3 and so on.");
    assertReadablePages(pages);

    const provider = getProvider();
    const chars = pages.reduce((n, p) => n + p.text.length, 0);
    const book = ledger();

    // Hold back an estimated cost first, and stop if today's or this month's ceiling would be passed.
    const estimate = estimateAnalysisMicros(provider.model, chars);
    await reserveOrStop(book, estimate);
    let result;
    let ticket;
    try {
      ticket = await book.openDocument(chars, limits.maxQuestions);
      result = await analyzeText(provider, pages);
    } catch (err) {
      // The ledger failing to open a ticket happens before any model call, so that is also given back.
      if (wasNotBilled(err) || err instanceof LedgerUnavailableError) await quietly(() => book.adjust(-estimate));
      throw err;
    }
    // Replace the estimate with what the call really cost.
    await quietly(() => book.adjust(costMicros(result.model, result.usage.inputTokens, result.usage.outputTokens) - estimate));
    return Response.json({ ...result, ticket: { id: ticket.ticket, questionsLeft: ticket.questionsLeft, total: limits.maxQuestions } }, { headers: JSON_HEADERS });
  } catch (err) {
    return errorResponse(err);
  }
}
