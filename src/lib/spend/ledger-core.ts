/**
 * The ledger: a few numbers that keep one person from using up the AI budget.
 *
 *  - How much has been spent today and this month, in micro-dollars.
 *  - For each analysed document, a random ticket number with how many questions are left and how many characters
 *    the document had. A question needs a ticket, so the count cannot be got round by sending requests by hand.
 *
 * It never holds text, addresses or anything that names a person. Tickets expire, and old counters are swept away.
 *
 * This file has no imports, because it also runs inside the Durable Object on Cloudflare, where the
 * same code sits behind one shared copy. Locally and in tests it runs in memory.
 */

export type SpendLimitsMicros = { dayMicros: number; monthMicros: number };

export type ReserveResult = { ok: true } | { ok: false; scope: "day" | "month" };

export type TakeResult = { ok: true; questionsLeft: number } | { ok: false; reason: "unknown" | "none_left" | "too_big" };

export interface Ledger {
  /** Add an estimated cost, if it fits under both ceilings. Nothing is added when it does not. */
  reserve(micros: number, limits: SpendLimitsMicros): Promise<ReserveResult>;
  /** Correct the estimate to the real cost. Negative to give money back. */
  adjust(deltaMicros: number): Promise<void>;
  /** A new ticket for an analysed document of this many characters, good for this many questions. */
  openDocument(chars: number, questions: number): Promise<{ ticket: string; questionsLeft: number }>;
  /** Use up one question. Fails if the ticket is unknown or expired, has none left, or the document sent is bigger than the one analysed. */
  takeQuestion(ticket: string, chars: number): Promise<TakeResult>;
  /** The question could not be answered, so it does not count. */
  giveBackQuestion(ticket: string): Promise<void>;
}

/** The part of Durable Object storage this uses, so memory can stand in for it. */
export interface LedgerStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<unknown>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
}

export class MapStorage implements LedgerStorage {
  private map = new Map<string, unknown>();
  async get<T>(key: string) {
    return this.map.get(key) as T | undefined;
  }
  async put(key: string, value: unknown) {
    this.map.set(key, value);
  }
  async delete(key: string) {
    return this.map.delete(key);
  }
  async list<T>(options: { prefix: string }) {
    const out = new Map<string, T>();
    for (const [k, v] of this.map) if (k.startsWith(options.prefix)) out.set(k, v as T);
    return out;
  }
}

type Doc = { chars: number; left: number; total: number; expires: number };

export const TICKET_TTL_MS = 12 * 60 * 60 * 1000;
const SWEEP_EVERY_MS = 60 * 60 * 1000;
const KEEP_COUNTERS_DAYS = 40;

const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7);

/**
 * Every method runs one at a time, in the order asked, so two requests can never both read the same
 * number and both pass a ceiling. (Inside a Durable Object that is also true of storage calls, but
 * this does not depend on it, and in memory it is needed.)
 */
export class LedgerCore implements Ledger {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private storage: LedgerStorage,
    private now: () => number = Date.now,
    private randomId: () => string = () => crypto.randomUUID().replace(/-/g, ""),
  ) {}

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  reserve(micros: number, limits: SpendLimitsMicros): Promise<ReserveResult> {
    return this.serial(() => this.doReserve(micros, limits));
  }
  adjust(deltaMicros: number): Promise<void> {
    return this.serial(() => this.doAdjust(deltaMicros));
  }
  openDocument(chars: number, questions: number): Promise<{ ticket: string; questionsLeft: number }> {
    return this.serial(() => this.doOpenDocument(chars, questions));
  }
  takeQuestion(ticket: string, chars: number): Promise<TakeResult> {
    return this.serial(() => this.doTakeQuestion(ticket, chars));
  }
  giveBackQuestion(ticket: string): Promise<void> {
    return this.serial(() => this.doGiveBackQuestion(ticket));
  }

  private async doReserve(micros: number, limits: SpendLimitsMicros): Promise<ReserveResult> {
    const t = this.now();
    const dKey = `day:${dayKey(t)}`;
    const mKey = `month:${monthKey(t)}`;
    const [day, month] = [(await this.storage.get<number>(dKey)) ?? 0, (await this.storage.get<number>(mKey)) ?? 0];
    if (day + micros > limits.dayMicros) return { ok: false, scope: "day" };
    if (month + micros > limits.monthMicros) return { ok: false, scope: "month" };
    await this.storage.put(dKey, day + micros);
    await this.storage.put(mKey, month + micros);
    return { ok: true };
  }

  private async doAdjust(deltaMicros: number): Promise<void> {
    if (!Number.isFinite(deltaMicros) || deltaMicros === 0) return;
    const t = this.now();
    for (const key of [`day:${dayKey(t)}`, `month:${monthKey(t)}`]) {
      const current = (await this.storage.get<number>(key)) ?? 0;
      await this.storage.put(key, Math.max(0, current + Math.round(deltaMicros)));
    }
  }

  private async doOpenDocument(chars: number, questions: number): Promise<{ ticket: string; questionsLeft: number }> {
    const t = this.now();
    await this.sweep(t);
    const ticket = this.randomId();
    const doc: Doc = { chars: Math.max(0, Math.floor(chars)), left: questions, total: questions, expires: t + TICKET_TTL_MS };
    await this.storage.put(`doc:${ticket}`, doc);
    return { ticket, questionsLeft: questions };
  }

  private async doTakeQuestion(ticket: string, chars: number): Promise<TakeResult> {
    if (!/^[0-9a-f]{32}$/.test(ticket)) return { ok: false, reason: "unknown" };
    const key = `doc:${ticket}`;
    const doc = await this.storage.get<Doc>(key);
    if (!doc || doc.expires <= this.now()) {
      if (doc) await this.storage.delete(key);
      return { ok: false, reason: "unknown" };
    }
    if (doc.left <= 0) return { ok: false, reason: "none_left" };
    // A little room, since the document sent back is the one we returned, but never a bigger one.
    if (chars > doc.chars * 1.05 + 1000) return { ok: false, reason: "too_big" };
    doc.left -= 1;
    await this.storage.put(key, doc);
    return { ok: true, questionsLeft: doc.left };
  }

  private async doGiveBackQuestion(ticket: string): Promise<void> {
    const key = `doc:${ticket}`;
    const doc = await this.storage.get<Doc>(key);
    if (!doc) return;
    doc.left = Math.min(doc.total, doc.left + 1);
    await this.storage.put(key, doc);
  }

  /** Forget expired tickets and counters from long ago, at most once an hour, so nothing piles up. */
  private async sweep(t: number): Promise<void> {
    const last = (await this.storage.get<number>("meta:lastSweep")) ?? 0;
    if (t - last < SWEEP_EVERY_MS) return;
    await this.storage.put("meta:lastSweep", t);
    for (const [k, doc] of await this.storage.list<Doc>({ prefix: "doc:" })) if (doc.expires <= t) await this.storage.delete(k);
    const oldest = dayKey(t - KEEP_COUNTERS_DAYS * 24 * 60 * 60 * 1000);
    for (const k of (await this.storage.list<number>({ prefix: "day:" })).keys()) if (k.slice(4) < oldest) await this.storage.delete(k);
    for (const k of (await this.storage.list<number>({ prefix: "month:" })).keys()) if (k.slice(6) < oldest.slice(0, 7)) await this.storage.delete(k);
  }
}
