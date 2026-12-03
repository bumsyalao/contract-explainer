import { cloudflareEnv } from "@/lib/cloudflare-env";
import { LedgerCore, MapStorage, type Ledger, type ReserveResult, type SpendLimitsMicros, type TakeResult } from "./ledger-core";

export type { Ledger } from "./ledger-core";

/** The ledger could not be reached, or is not set up. Spending is refused rather than left unwatched. */
export class LedgerUnavailableError extends Error {
  constructor() {
    super("The spending ledger is not available.");
    this.name = "LedgerUnavailableError";
  }
}

type DurableObjectBinding = {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(url: string, init: RequestInit): Promise<Response> };
};

/** Talks to the one shared Durable Object. */
export class DurableLedger implements Ledger {
  constructor(private binding: DurableObjectBinding) {}

  private async call<T>(op: string, args: unknown[]): Promise<T> {
    try {
      const stub = this.binding.get(this.binding.idFromName("ledger"));
      const res = await stub.fetch("https://ledger.internal/op", { method: "POST", body: JSON.stringify({ op, args }) });
      if (!res.ok) throw new Error(`ledger ${res.status}`);
      return (await res.json()) as T;
    } catch {
      throw new LedgerUnavailableError();
    }
  }

  reserve(micros: number, limits: SpendLimitsMicros) {
    return this.call<ReserveResult>("reserve", [micros, limits]);
  }
  async adjust(deltaMicros: number) {
    await this.call("adjust", [deltaMicros]);
  }
  openDocument(chars: number, questions: number) {
    return this.call<{ ticket: string; questionsLeft: number }>("openDocument", [chars, questions]);
  }
  takeQuestion(ticket: string, chars: number) {
    return this.call<TakeResult>("takeQuestion", [ticket, chars]);
  }
  async giveBackQuestion(ticket: string) {
    await this.call("giveBackQuestion", [ticket]);
  }
}

let memory: LedgerCore | null = null;

/**
 * The shared ledger on Cloudflare. On a Worker without the binding it refuses, so a deploy that forgot it
 * cannot run unwatched. Anywhere else (a laptop, tests, another host) it counts in memory, which only sees
 * the one running copy.
 */
export function getLedger(): Ledger {
  const env = cloudflareEnv();
  if (env) {
    const binding = env.LEDGER as DurableObjectBinding | undefined;
    if (binding && typeof binding.idFromName === "function") return new DurableLedger(binding);
    throw new LedgerUnavailableError();
  }
  memory ??= new LedgerCore(new MapStorage());
  return memory;
}

/** For tests: start the in-memory ledger again. */
export function resetMemoryLedger() {
  memory = null;
}
