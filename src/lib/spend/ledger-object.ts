/**
 * The Durable Object that holds the ledger on Cloudflare. There is one shared copy, so every copy of the Worker
 * counts against the same numbers. It is exported from cloudflare/worker.mjs and named in wrangler.jsonc.
 *
 * No imports from the app (including "@/"), because it is bundled on its own by wrangler.
 */
import { LedgerCore, type LedgerStorage } from "./ledger-core";

type State = { storage: LedgerStorage };

const OPS = ["reserve", "adjust", "openDocument", "takeQuestion", "giveBackQuestion"] as const;
type Op = (typeof OPS)[number];

export class LedgerObject {
  private core: LedgerCore;

  constructor(state: State) {
    this.core = new LedgerCore(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    let body: { op?: string; args?: unknown[] };
    try {
      body = (await request.json()) as { op?: string; args?: unknown[] };
    } catch {
      return new Response("bad request", { status: 400 });
    }
    if (!OPS.includes(body.op as Op) || !Array.isArray(body.args)) return new Response("bad request", { status: 400 });
    const method = this.core[body.op as Op] as (...a: unknown[]) => Promise<unknown>;
    const result = await method.apply(this.core, body.args);
    return Response.json(result ?? null);
  }
}
