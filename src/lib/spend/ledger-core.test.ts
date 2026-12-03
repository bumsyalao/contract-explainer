import { describe, expect, it } from "vitest";
import { LedgerCore, MapStorage, TICKET_TTL_MS } from "./ledger-core";

const LIMITS = { dayMicros: 1_000_000, monthMicros: 3_000_000 };
const DAY = 24 * 60 * 60 * 1000;
function make(start = Date.UTC(2026, 11, 3, 12)) {
  const clock = { t: start };
  let n = 0;
  const storage = new MapStorage();
  const core = new LedgerCore(storage, () => clock.t, () => (++n).toString(16).padStart(32, "0"));
  return { core, clock, storage };
}

describe("spending ceilings", () => {
  it("lets spending through until the day's ceiling, then refuses and says why", async () => {
    const { core } = make();
    expect(await core.reserve(600_000, LIMITS)).toEqual({ ok: true });
    expect(await core.reserve(400_000, LIMITS)).toEqual({ ok: true });
    expect(await core.reserve(1, LIMITS)).toEqual({ ok: false, scope: "day" });
  });

  it("adds nothing when a request is refused", async () => {
    const { core } = make();
    await core.reserve(900_000, LIMITS);
    expect((await core.reserve(200_000, LIMITS)).ok).toBe(false);
    expect(await core.reserve(100_000, LIMITS)).toEqual({ ok: true });
  });

  it("starts a new day at midnight UTC, but the month keeps counting", async () => {
    const { core, clock } = make();
    for (let i = 0; i < 3; i++) {
      expect(await core.reserve(1_000_000, LIMITS)).toEqual({ ok: true });
      clock.t += DAY;
    }
    expect(await core.reserve(1, LIMITS)).toEqual({ ok: false, scope: "month" });
  });

  it("starts a new month on the 1st", async () => {
    const { core, clock } = make(Date.UTC(2026, 11, 30, 12));
    for (const d of [0, 1]) {
      await core.reserve(1_000_000, { dayMicros: 1_000_000, monthMicros: 1_000_000 });
      clock.t += d * DAY;
    }
    // 31 Dec used the month's money. 1 Jan is a new month.
    clock.t = Date.UTC(2027, 0, 1, 1);
    expect(await core.reserve(1_000_000, { dayMicros: 1_000_000, monthMicros: 1_000_000 })).toEqual({ ok: true });
  });

  it("corrects an estimate to the real cost, up or down, and never goes below zero", async () => {
    const { core } = make();
    await core.reserve(800_000, LIMITS);
    await core.adjust(-700_000);
    expect(await core.reserve(900_000, LIMITS)).toEqual({ ok: true });
    await core.adjust(-5_000_000);
    expect(await core.reserve(1_000_000, LIMITS)).toEqual({ ok: true });
  });

  it("is safe when many requests arrive together: the ceiling is never passed", async () => {
    const { core } = make();
    const results = await Promise.all(Array.from({ length: 30 }, () => core.reserve(100_000, LIMITS)));
    expect(results.filter((r) => r.ok)).toHaveLength(10);
  });

  it("a ceiling of zero pauses everything", async () => {
    const { core } = make();
    expect(await core.reserve(1, { dayMicros: 0, monthMicros: 0 })).toEqual({ ok: false, scope: "day" });
  });
});

describe("document tickets", () => {
  it("counts questions down and refuses once they are used", async () => {
    const { core } = make();
    const { ticket, questionsLeft } = await core.openDocument(10_000, 3);
    expect(questionsLeft).toBe(3);
    expect(await core.takeQuestion(ticket, 10_000)).toEqual({ ok: true, questionsLeft: 2 });
    expect(await core.takeQuestion(ticket, 10_000)).toEqual({ ok: true, questionsLeft: 1 });
    expect(await core.takeQuestion(ticket, 10_000)).toEqual({ ok: true, questionsLeft: 0 });
    expect(await core.takeQuestion(ticket, 10_000)).toEqual({ ok: false, reason: "none_left" });
  });

  it("cannot be replayed to get the questions back: the count lives on the server", async () => {
    const { core } = make();
    const { ticket } = await core.openDocument(1000, 1);
    await core.takeQuestion(ticket, 1000);
    for (let i = 0; i < 5; i++) expect(await core.takeQuestion(ticket, 1000)).toEqual({ ok: false, reason: "none_left" });
  });

  it("gives a question back when no answer came, but never above the original number", async () => {
    const { core } = make();
    const { ticket } = await core.openDocument(1000, 2);
    await core.takeQuestion(ticket, 1000);
    await core.giveBackQuestion(ticket);
    await core.giveBackQuestion(ticket);
    expect(await core.takeQuestion(ticket, 1000)).toEqual({ ok: true, questionsLeft: 1 });
  });

  it("refuses an unknown, malformed or expired ticket", async () => {
    const { core, clock } = make();
    expect(await core.takeQuestion("0".repeat(32), 10)).toEqual({ ok: false, reason: "unknown" });
    expect(await core.takeQuestion("../../etc", 10)).toEqual({ ok: false, reason: "unknown" });
    expect(await core.takeQuestion("", 10)).toEqual({ ok: false, reason: "unknown" });
    const { ticket } = await core.openDocument(1000, 5);
    clock.t += TICKET_TTL_MS + 1;
    expect(await core.takeQuestion(ticket, 1000)).toEqual({ ok: false, reason: "unknown" });
  });

  it("refuses questions that carry a much bigger document than the one analysed", async () => {
    const { core } = make();
    const { ticket } = await core.openDocument(10_000, 5);
    expect(await core.takeQuestion(ticket, 50_000)).toEqual({ ok: false, reason: "too_big" });
    expect(await core.takeQuestion(ticket, 10_000)).toMatchObject({ ok: true });
  });

  it("gives every document its own ticket and its own count", async () => {
    const { core } = make();
    const a = await core.openDocument(1000, 1);
    const b = await core.openDocument(1000, 1);
    expect(a.ticket).not.toBe(b.ticket);
    await core.takeQuestion(a.ticket, 1000);
    expect(await core.takeQuestion(b.ticket, 1000)).toMatchObject({ ok: true });
  });

  it("generates unguessable ticket numbers by default", async () => {
    const core = new LedgerCore(new MapStorage());
    const { ticket } = await core.openDocument(1, 1);
    expect(ticket).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe("what is stored, and for how long", () => {
  it("holds only numbers: counters, and for a ticket a size and a count", async () => {
    const { core, storage } = make();
    await core.reserve(5, LIMITS);
    await core.openDocument(1234, 5);
    const all = await storage.list<unknown>({ prefix: "" });
    for (const [key, value] of all) {
      const shape = typeof value === "number" ? "number" : JSON.stringify(Object.entries(value as object).map(([k, v]) => `${k}:${typeof v}`));
      expect(["number", '["chars:number","left:number","total:number","expires:number"]']).toContain(shape);
      expect(key).toMatch(/^(day:|month:|doc:|meta:)/);
    }
  });

  it("sweeps expired tickets and old counters, at most once an hour", async () => {
    const { core, clock, storage } = make();
    await core.reserve(5, LIMITS);
    await core.openDocument(1, 1);
    clock.t += 75 * DAY;
    await core.openDocument(1, 1); // triggers the sweep
    const keys = [...(await storage.list<unknown>({ prefix: "" })).keys()];
    expect(keys.filter((k) => k.startsWith("doc:"))).toHaveLength(1);
    expect(keys.filter((k) => k.startsWith("day:") || k.startsWith("month:"))).toHaveLength(0);
  });
});
