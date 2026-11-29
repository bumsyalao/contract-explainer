/**
 * Writes the 8 held-out synthetic eval PDFs and labels.json into evals/heldout.
 *   npx tsx evals/build-heldout.ts
 */
import { build } from "./build-contracts";
import { HELDOUT } from "./heldout";

build(HELDOUT, "evals/heldout");
