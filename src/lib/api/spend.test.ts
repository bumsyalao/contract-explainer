import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { KEY_TERMS_SYSTEM, RISK_FLAGS_SYSTEM } from "@/lib/analysis/prompts";
import { InvalidModelOutputError } from "@/lib/analysis/call";
import type { GenerateRequest, LlmProvider } from "@/lib/llm/types";
import { ProviderError } from "@/lib/llm/types";
import { costMicros } from "@/lib/spend/cost";
import { LedgerUnavailableError } from "@/lib/spend/ledger";
import { LedgerCore, MapStorage, type Ledger } from "@/lib/spend/ledger-core";
import { handleAnalyzeText, handleAsk } from "./handlers";
import { SAMPLE_CACHE } from "./sample";

const MODEL = "openai/gpt-oss-120b";
const SENTENCE = "The Supplier shall deliver the services described in Schedule 2 and the Customer shall pay each invoice within thirty days of receiving it. ";
const pages = [{ page: 1, text: SENTENCE.repeat(8).trim() }];

/** A ledger that also adds up the net money held, so tests can see what was charged in the end. */
class Spy implements Ledger {
  core = new LedgerCore(new MapStorage());
  net = 0;
  fail = false;
  reserve: Ledger["reserve"] = async (m, l) => {
    this.check();
    const r = await this.core.reserve(m, l);
    if (r.ok) this.net += m;
    return r;
  };
  adjust: Ledger["adjust"] = async (d) => {
    this.net += d;
    return this.core.adjust(d);
  };
  openDocument: Ledger["openDocument"] = async (c, q) => (this.check(), this.core.openDocument(c, q));
  takeQuestion: Ledger["takeQuestion"] = async (t, c) => (this.check(), this.core.takeQuestion(t, c));
  giveBackQuestion: Ledger["giveBackQuestion"] = (t) => this.core.giveBackQuestion(t);
  private check() {
    if (this.fail) throw new LedgerUnavailableError();
  }
}

function provider(opts: { usage?: { inputTokens: number; outputTokens: number }; throws?: unknown } = {}) {
  const calls: GenerateRequest[] = [];
  const p: LlmProvider & { calls: GenerateRequest[] } = {
    name: "test",
    model: MODEL,
    calls,
    async generate(req: GenerateRequest) {
      calls.push(req);
      if (opts.throws) throw opts.throws;
      const json =
        req.system === KEY_TERMS_SYSTEM
          ? { document_type: "other", summary: "s", parties: [], key_terms: [] }
          : req.system === RISK_FLAGS_SYSTEM
            ? { flags: [] }
            : { answerable: false, answer: "", citations: [] };
      return { json, rawText: JSON.stringify(json), model: MODEL, usage: opts.usage ?? { inputTokens: 0, outputTokens: 0 }, latencyMs: 0 };
    },
  };
  return p;
}

const analyseReq = () => new Request("http://x/api/analyze-text", { method: "POST", body: JSON.stringify({ pages }) });
const askReq = (body: unknown) => new Request("http://x/api/ask", { method: "POST", body: JSON.stringify(body) });
const json = async (r: Response) => (await r.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeEach(() => {
  delete process.env.DAILY_SPEND_LIMIT_USD;
  delete process.env.MONTHLY_SPEND_LIMIT_USD;
});
afterEach(() => {
  delete process.env.DAILY_SPEND_LIMIT_USD;
  delete process.env.MONTHLY_SPEND_LIMIT_USD;
});

describe("analysis and the spending ceiling", () => {
  it("charges what the call really cost, and hands back a ticket for 5 questions", async () => {
    const book = new Spy();
    const p = provider({ usage: { inputTokens: 10_000, outputTokens: 2_000 } });
    const res = await handleAnalyzeText(analyseReq(), () => p, () => true, () => book);
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ticket).toMatchObject({ questionsLeft: 5, total: 5 });
    expect(body.ticket.id).toMatch(/^[0-9a-f]{32}$/);
    // Two calls, each reported 10,000 in and 2,000 out.
    expect(book.net).toBe(costMicros(MODEL, 20_000, 4_000));
  });

  it("stops before calling the model when today's ceiling is reached, with a friendly 503", async () => {
    process.env.DAILY_SPEND_LIMIT_USD = "0.001";
    const book = new Spy();
    const p = provider();
    const res = await handleAnalyzeText(analyseReq(), () => p, () => true, () => book);
    expect(res.status).toBe(503);
    const body = await json(res);
    expect(body.error.code).toBe("BUDGET_REACHED");
    expect(body.error.message).toMatch(/today/);
    expect(p.calls).toHaveLength(0);
    expect(book.net).toBe(0);
  });

  it("says 'this month' when the monthly ceiling is the one reached", async () => {
    process.env.MONTHLY_SPEND_LIMIT_USD = "0.001";
    const res = await handleAnalyzeText(analyseReq(), () => provider(), () => true, () => new Spy());
    expect((await json(res)).error.message).toMatch(/this month/);
  });

  it("stops when the ceiling is used up by earlier analyses", async () => {
    process.env.DAILY_SPEND_LIMIT_USD = "0.02";
    const book = new Spy();
    const p = provider({ usage: { inputTokens: 40_000, outputTokens: 5_000 } });
    const first = await handleAnalyzeText(analyseReq(), () => p, () => true, () => book);
    expect(first.status).toBe(200);
    const second = await handleAnalyzeText(analyseReq(), () => p, () => true, () => book);
    expect(second.status).toBe(503);
  });

  it("gives the money back when the AI service refuses or cannot be reached", async () => {
    const book = new Spy();
    const res = await handleAnalyzeText(analyseReq(), () => provider({ throws: new ProviderError("down") }), () => true, () => book);
    expect(res.status).toBe(502);
    expect(book.net).toBe(0);
  });

  it("keeps the estimate when the model ran but gave an answer that could not be used", async () => {
    const book = new Spy();
    const res = await handleAnalyzeText(analyseReq(), () => provider({ throws: new InvalidModelOutputError("bad", []) }), () => true, () => book);
    expect(res.status).toBe(502);
    expect(book.net).toBeGreaterThan(0);
  });

  it("refuses to run unwatched when the ledger cannot be reached", async () => {
    const book = new Spy();
    book.fail = true;
    const p = provider();
    const res = await handleAnalyzeText(analyseReq(), () => p, () => true, () => book);
    expect(res.status).toBe(503);
    expect((await json(res)).error.code).toBe("LEDGER_UNAVAILABLE");
    expect(p.calls).toHaveLength(0);
  });
});

describe("questions need a ticket, and the count is kept by the server", () => {
  async function analysed(book: Spy) {
    const res = await handleAnalyzeText(analyseReq(), () => provider(), () => true, () => book);
    const body = await json(res);
    return { clauses: body.clauses, ticket: body.ticket.id as string };
  }

  it("refuses a question with no ticket, a made-up ticket or an expired one, without calling the model", async () => {
    const book = new Spy();
    const { clauses } = await analysed(book);
    const p = provider();
    for (const ticket of [undefined, "0".repeat(32), "nonsense"]) {
      const res = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => p, () => true, () => book);
      expect([res.status, (await json(res)).error.code]).toEqual([403, "TICKET_INVALID"]);
    }
    expect(p.calls).toHaveLength(0);
  });

  it("answers 5 questions, counting down, then refuses the 6th even if the page is tampered with", async () => {
    const book = new Spy();
    const { clauses, ticket } = await analysed(book);
    const p = provider();
    const left: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await handleAsk(askReq({ question: `Question ${i}, when is payment due?`, clauses, ticket }), () => p, () => true, () => book);
      expect(res.status).toBe(200);
      left.push((await json(res)).questionsLeft);
    }
    expect(left).toEqual([4, 3, 2, 1, 0]);
    const sixth = await handleAsk(askReq({ question: "One more, when is payment due?", clauses, ticket }), () => p, () => true, () => book);
    expect([sixth.status, (await json(sixth)).error.code]).toEqual([429, "QUESTION_LIMIT"]);
    expect(p.calls).toHaveLength(5); // the sixth never reached the model
  });

  it("gives the question back, and the money, when the AI service fails", async () => {
    const book = new Spy();
    const { clauses, ticket } = await analysed(book);
    const before = book.net;
    const res = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => provider({ throws: new ProviderError("down") }), () => true, () => book);
    expect(res.status).toBe(502);
    expect(book.net).toBe(before);
    const retry = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => provider(), () => true, () => book);
    expect((await json(retry)).questionsLeft).toBe(4);
  });

  it("does not use up a question or any money on a verdict question", async () => {
    const book = new Spy();
    const { clauses, ticket } = await analysed(book);
    const before = book.net;
    const res = await handleAsk(askReq({ question: "Is it safe to sign this?", clauses, ticket }), () => provider(), () => true, () => book);
    expect((await json(res)).status).toBe("declined");
    expect(book.net).toBe(before);
    const next = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => provider(), () => true, () => book);
    expect((await json(next)).questionsLeft).toBe(4);
  });

  it("refuses a ticket used with a much bigger document than the one analysed", async () => {
    const book = new Spy();
    const { ticket } = await analysed(book);
    const big = [{ id: "1", page: 1, start: 0, end: 1, text: "word ".repeat(2000) }];
    const res = await handleAsk(askReq({ question: "q about payment?", clauses: big, ticket }), () => provider(), () => true, () => book);
    expect(res.status).toBe(400);
  });

  it("stops at the spending ceiling and does not use up the question", async () => {
    const book = new Spy();
    const { clauses, ticket } = await analysed(book);
    process.env.DAILY_SPEND_LIMIT_USD = "0.00001";
    const res = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => provider(), () => true, () => book);
    expect((await json(res)).error.code).toBe("BUDGET_REACHED");
    delete process.env.DAILY_SPEND_LIMIT_USD;
    const ok = await handleAsk(askReq({ question: "When is payment due?", clauses, ticket }), () => provider(), () => true, () => book);
    expect((await json(ok)).questionsLeft).toBe(4);
  });

  it("lets the saved sample be asked about with no ticket, and still counts the money", async () => {
    const book = new Spy();
    const clauses = SAMPLE_CACHE.analysis.clauses;
    const res = await handleAsk(askReq({ question: "When is payment due?", clauses }), () => provider({ usage: { inputTokens: 1500, outputTokens: 100 } }), () => true, () => book);
    expect(res.status).toBe(200);
    expect(book.net).toBe(costMicros(MODEL, 1500, 100));
    // Change one word and it is no longer the sample.
    const changed = clauses.map((c, i) => (i === 0 ? { ...c, text: c.text + " extra" } : c));
    const res2 = await handleAsk(askReq({ question: "When is payment due?", clauses: changed }), () => provider(), () => true, () => book);
    expect(res2.status).toBe(403);
  });
});
