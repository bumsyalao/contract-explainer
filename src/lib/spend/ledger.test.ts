import { afterEach, describe, expect, it } from "vitest";
import { DurableLedger, getLedger, LedgerUnavailableError, resetMemoryLedger } from "./ledger";
import { MapStorage } from "./ledger-core";
import { LedgerObject } from "./ledger-object";

const KEY = Symbol.for("__cloudflare-context__");
const setCloudflare = (env: Record<string, unknown> | undefined) => {
  (globalThis as Record<symbol, unknown>)[KEY] = env === undefined ? undefined : { env };
};
afterEach(() => {
  setCloudflare(undefined);
  resetMemoryLedger();
});

/** A stand-in for the Durable Object namespace that runs the real LedgerObject class in this process. */
function fakeNamespace(onFetch?: () => void) {
  const object = new LedgerObject({ storage: new MapStorage() });
  return {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async (url: string, init: RequestInit) => {
        onFetch?.();
        return object.fetch(new Request(url, init));
      },
    }),
  };
}

describe("getLedger", () => {
  it("counts in memory away from Cloudflare, and keeps the same ledger between calls", async () => {
    const a = getLedger();
    const { ticket } = await a.openDocument(100, 1);
    expect((await getLedger().takeQuestion(ticket, 100)).ok).toBe(true);
  });

  it("uses the shared Durable Object on Cloudflare", async () => {
    let used = 0;
    setCloudflare({ LEDGER: fakeNamespace(() => used++) });
    await getLedger().reserve(1, { dayMicros: 10, monthMicros: 10 });
    expect(used).toBe(1);
  });

  it("refuses to run unwatched on a Worker that has no ledger binding", () => {
    setCloudflare({});
    expect(() => getLedger()).toThrow(LedgerUnavailableError);
  });
});

describe("DurableLedger talking to the Durable Object class", () => {
  it("does the whole round trip: spend, tickets, questions, give back", async () => {
    const book = new DurableLedger(fakeNamespace());
    const limits = { dayMicros: 1000, monthMicros: 5000 };
    expect(await book.reserve(600, limits)).toEqual({ ok: true });
    expect(await book.reserve(600, limits)).toEqual({ ok: false, scope: "day" });
    await book.adjust(-600);
    expect(await book.reserve(900, limits)).toEqual({ ok: true });
    const { ticket, questionsLeft } = await book.openDocument(500, 2);
    expect(questionsLeft).toBe(2);
    expect(await book.takeQuestion(ticket, 500)).toEqual({ ok: true, questionsLeft: 1 });
    await book.giveBackQuestion(ticket);
    expect(await book.takeQuestion(ticket, 500)).toEqual({ ok: true, questionsLeft: 1 });
    expect(await book.takeQuestion(ticket, 500)).toEqual({ ok: true, questionsLeft: 0 });
    expect(await book.takeQuestion(ticket, 500)).toEqual({ ok: false, reason: "none_left" });
  });

  it("reports the ledger as unavailable when the object fails, rather than carrying on", async () => {
    const broken = { idFromName: () => "x", get: () => ({ fetch: async () => new Response("boom", { status: 500 }) }) };
    await expect(new DurableLedger(broken).reserve(1, { dayMicros: 1, monthMicros: 1 })).rejects.toBeInstanceOf(LedgerUnavailableError);
    const throwing = { idFromName: () => "x", get: () => ({ fetch: async () => { throw new Error("network"); } }) };
    await expect(new DurableLedger(throwing).openDocument(1, 1)).rejects.toBeInstanceOf(LedgerUnavailableError);
  });

  it("the object turns away unknown operations and bad bodies", async () => {
    const object = new LedgerObject({ storage: new MapStorage() });
    const post = (body: string) => object.fetch(new Request("https://x/op", { method: "POST", body }));
    expect((await post("not json")).status).toBe(400);
    expect((await post(JSON.stringify({ op: "constructor", args: [] }))).status).toBe(400);
    expect((await post(JSON.stringify({ op: "reserve" }))).status).toBe(400);
  });
});
