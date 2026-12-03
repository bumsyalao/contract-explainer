// The Worker's entry point. It is the one OpenNext builds, plus the Durable Object that holds the spending ledger
// (see src/lib/spend and DECISIONS.md, D30). `npm run cf:build` writes .open-next/worker.js first.
import openNext from "../.open-next/worker.js";

export * from "../.open-next/worker.js";
export { LedgerObject } from "../src/lib/spend/ledger-object.ts";
export default openNext;
