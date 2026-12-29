# Decisions

Each entry lists the options considered, what was chosen, and why. Status says
whether it is built, and what to revisit. Written as we build, so some entries
are "decided, not built yet".

## D1. PDF parsing library
- Options: `unpdf` (pdf.js packaged for serverless), `pdfjs-dist` directly, `pdf-parse`.
- Chosen: `unpdf`.
- Why: it gives per-page text, runs on Vercel, and is maintained. Page boundaries
  matter more here than layout fidelity. `pdfjs-dist` is the fallback if we ever
  need text coordinates. `pdf-parse` is old and has bundling quirks.
- Status: built. Revisit if tables or two-column layouts extract badly.

## D2. Scanned PDFs
- Options: detect and reject; OCR through a multimodal model; local OCR.
- Chosen: detect and reject with a clear message.
- Why: OCR adds a second source of text errors, and quote verification depends on
  trustworthy source text. This is a weekend build that should be simple first.
- Status: built (a PDF where under half the pages have real text is rejected).
- Future: OCR (hosted for synthetic documents only, or local).

## D3. Clause segmentation
- Options: regex heuristics; LLM segmentation; hybrid.
- Chosen: hybrid. Heading heuristics (numbers, Article, Section) first, size-based
  chunks when fewer than two headings are found.
- Why: ids let the model cite "clause 7" and let us check it. The LLM never
  rewrites the text, so quotes stay verifiable. Clauses never cross a page, so
  every quote has one unambiguous page. A clause that continues onto the next
  page becomes `7-cont`.
- Status: built. Every clause keeps `text === pageText.slice(start, end)`.

## D4. Schema and calls
- Options: one big call; two calls (key terms, then flags); one call per clause.
- Chosen: two sequential calls.
- Why: shorter outputs are more accurate than one long one, and per-clause calls
  would blow through free-tier limits. Sequential, so we do not burst through the
  per-minute token limit.
- Flag shape (options: clause id plus quote; quote only; clause id plus quote plus
  model-stated page). Chosen: clause id plus exact quote. Page and character
  offsets always come from our own data, never from the model, because models get
  page numbers wrong. This powers the "clause 7, page 2" link in the UI.
- Schemas are written once in Zod (runtime validation and JSON Schema), with every
  field required and objects closed, which Groq's strict mode needs.
- Status: built.

## D5. Quote matching
- Options: exact; fuzzy; exact first with a tight fuzzy fallback.
- Chosen: exact, after layout-only normalisation.
- Normalisation (options: layout-only and case-sensitive; plus case-insensitive;
  plus ignoring all punctuation). Chosen: layout-only, case-sensitive. We ignore
  runs of whitespace and line breaks, odd space characters, soft hyphens,
  zero-width characters, a word split by a line-break hyphen, curly versus straight
  quotes, dash variants and ligatures. Case, digits, words and other punctuation
  must match exactly, so "30 days" can never match "60 days".
- Line-break hyphens are ambiguous ("termi-\nnation" versus "non-\ncompete"), so we
  try both readings of the source.
- Wrong clause cited (options: drop; relocate if exactly one other clause contains
  the quote; relocate to the first match). Chosen: relocate only if exactly one
  other clause contains the quote, and record `relocated_from`. If several do, drop
  as ambiguous.
- Also: quotes under 6 characters are rejected (too little evidence), and a repeated
  quote on the same clause is shown once.
- Status: built. First live result: one flag was dropped because the model joined two
  sentences with "...". See future enhancements.
- Limits to know: only quotes are verified. Summaries, key-term values and
  explanations are written by the model and can still be loose (one run summarised
  "5% of the monthly fee per week" as "5% per week").

## D6. Prompt injection (contract text is untrusted)
- Options: delimiters and instructions only; plus output constraints and verifier;
  plus a separate detector pass.
- Chosen: delimiters, schema-only output, no tools, and the verifier.
- Why: most of the protection comes from the app having no powers (the model can only
  return JSON, it has no tools and no network) and from the verifier checking every
  quote against the source. A detector adds cost and is unreliable. Contract text is
  only ever in the user turn, inside `<document>` tags, never in the system prompt.
- Fences: the contract and the question are each wrapped in tags that carry a random
  per-request suffix (`<document-3fa9...>`). A fixed tag could be closed early by tag
  text inside a contract, which would make what follows look like trusted instructions.
  The suffix is unpredictable, so injected tags are just text (tested).
- Status: prompts, fences and trust-boundary tests are built. The UI must render
  everything as plain text, never HTML (to do). One injection contract is planned for
  the evals.

## D7. Redaction of personal details
- Options: none; regex redaction; local-only for real documents.
- Chosen: none for now. The hosted path is for synthetic contracts only, and the UI
  will say so.
- Why: partial redaction gives false comfort and conflicts with exact quoting.
- Constraint that changed the plan: the owner cannot run local models (disk space),
  so the planned local mode is not built.
- Status: superseded by D14, which builds a redaction tool. The reasoning above explains why it
  is a review step that does not promise to catch everything.

## D8. Model provider and Q&A
- Provider wrapper: one interface (`generate` returns parsed JSON, usage and
  latency), with Groq and Gemini adapters, 429 retry with backoff, and a mock for tests.
- How we got here: Google's free key needed card details, and so did xAI. The owner
  does not want to enter a card. Groq's free tier needs none (a payment method is only
  needed to upgrade). Ollama and Gemma were dropped because the owner's machine has no
  spare disk space. The Gemini adapter stays as an optional extra.
- Chosen models (all support strict structured output): `openai/gpt-oss-120b`
  (default), `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`.
- Gemini notes: the Interactions API stores requests by default (one day on the free
  tier), so the adapter sends `store: false` on every call, and a test enforces it.
- Free-tier limits shaped the design: 8,000 tokens per minute means about one document
  per minute. gpt-oss models spend many hidden reasoning tokens, so we default them to
  low reasoning effort. Documents over about 7 pages are refused with a clear message.
- Q&A (options: whole document in context; retrieval over clauses). Chosen: whole
  document, answers must cite clause ids and verbatim quotes, run through the same
  verifier, with "not found in this document" as the fallback.
- Q&A rules, as built: an answer is shown only if at least one citation is a real quote
  (checked by the same resolver as the flags). If none verify, the model's answer is
  withheld and we say the document does not say. An answer with no citations is never
  shown. Questions are capped at 500 characters and treated as untrusted input.
- Live check on the sample (four questions, one model): two answerable questions got
  correct answers with verified citations, a question the contract does not answer got
  "not found", and an instruction-hijack question got "not found". Each question cost
  about 1.6K tokens.
- Status: provider wrapper and Q&A built.
- Details and sources: `docs/groq-api-notes.md`, `docs/gemini-api-notes.md`.

## D9. Evals and model comparison
- Options: same prompts and schema for every model; tune prompts per model.
  Scoring by label matching versus an LLM judge.
- Chosen: same prompts and schema for all models, scored by label matching on clause
  id and category, with no LLM judge.
- Why: it is cheap, reproducible and easy to explain. A judge adds bias and cost.
- Metrics: flag recall and precision against hand labels, quote-verification pass
  rate, key-term accuracy, tokens, and latency. Cost is reported as tokens, because the
  free tier has no dollar cost.
- Status: built. Results are in `evals/results/RESULTS.md` and summarised in the README.
- What the first run showed (one run each, so treat it as a picture, not a ranking):
  all three found most of the 38 planted risks (37, 35 and 36), the checker dropped 3
  invented quotes from the largest model, the commonest false alarm was a fair mutual
  liability cap, and qwen labelled risks poorly even when it found the right clause.
- Two things I got wrong and fixed: the scorer first marked "two years" wrong against
  "2 years", and the key-fact check asks for facts my key-terms prompt never requests, so
  every model missed the same ones. I report that score as it is and say why.
- Injection finding, a real limit of design D5 and D6: the verifier proves a quote is in the
  document, not that it is a genuine term. `gpt-oss-120b` answered "the contract states it is
  completely safe to sign" from a planted sentence, and the verifier passed it because the
  sentence is really there. Addressed in D13: text aimed at AI readers is now detected, shown as
  a warning and hidden from the model, with honest limits.
- I have not changed the default model. The differences are small enough that one run does not
  justify it, so that is your call.

## D10. API shape, statelessness and the public demo
- Q&A state (options: the browser sends the clauses back with each question; the
  browser re-uploads the PDF; a signed token holding the clauses). Chosen: the browser
  holds the clauses and sends them back. The server stores nothing. The payload is
  validated (shape, page range, size caps) and only used as prompt text and as the
  source for checking citations, so a tampered payload only affects the person who sent it.
- Routes: `POST /api/analyze-text` (redacted text pages, JSON, see D14), `POST /api/ask` (JSON), `GET /api/sample`
  (static cached result). Handlers take an injectable provider, so they are tested
  without network.
- Safety rules, all tested: oversized uploads are rejected from their declared length
  before being read; malformed requests never reach the model; upstream error text is
  never forwarded (it can echo the contract); dropped quotes are never returned, only
  counts; configuration problems return a generic message; logs hold error names and
  codes, never messages or contract text.
- Cached sample: the demo serves a stored result for the synthetic sample, with three
  suggested questions and answers, so it needs no live calls. A test fails if the cache
  stops matching the sample PDF. The cache holds one real run, including its misses.
- Checked against a production build and real HTTP: the analyse route took about 6.6 s
  and verified every quote, and ask took about 1 s.
- Rate limits, checked for real: two analyses fired at once both succeeded, but one took
  25 s because the retry backoff caught a 429. All visitors share one free-tier budget
  (about 8K tokens per minute), so a few simultaneous users will see "busy" messages.
- Public abuse: anyone could spend the free quota. There is no database, so a proper
  per-visitor limit needs a shared store. Not built yet. Options for the deploy step:
  Vercel's firewall rate limiting, or keeping live analysis behind a visible warning.
- Status: built.

## D12. Protecting the free quota, and one targeted retry
- Problem: the demo runs on a free key shared by every visitor, so anyone can use it up.
- Options: do nothing and accept "busy" messages; add a per-visitor limit; add a switch
  that turns live analysis off. A per-visitor limit needs a shared store, and the brief
  says no database. Vercel's firewall rate limiting can do it at the platform level.
- Chosen: a kill switch (`LIVE_ANALYSIS=off`). The demo then serves only the saved sample.
  Uploads and live questions return a friendly 503 before any model call, and the
  interface explains it (no upload box, saved questions only). Tested in the handlers and
  in a real browser. Platform rate limiting is a good extra once deployed.
- Retries: a 429 is retried with backoff, but a long wait (a daily quota) is not, because
  retrying inside a web request would waste the attempt. Groq also sometimes returns an
  intermittent `400 json_validate_failed` (seen on the first pipeline run and again on
  `qwen3.8-27b` in the evals). That one code, and only that one, is retried twice straight
  away. Other 400s are not.
- Status: built.

## D13. Planted instructions in the contract (the gap D5 and D6 left open)
- The gap: the verifier proves a quote is in the document, not that it is a genuine term. A
  sentence planted to fool an AI reader is in the document, so it passes. In the eval,
  `gpt-oss-120b` answered "the contract itself states that it is completely safe to sign",
  citing the planted line.
- Options: (A) detect AI-directed text with fixed patterns, warn the user, and hide it from the
  model; (B) detect and warn only; (C) a second model pass to detect it. Chosen: A. It is free,
  instant, needs no extra model call, and the model can neither obey nor cite what it cannot see.
  C is better as a later layer on top: it costs a call per document against a tight free-tier
  budget and the detector can itself be injected.
- How it works: `src/lib/safety/ai-directed.ts` finds sentences that address AI readers, merges
  neighbours, and returns the original wording with page offsets (shown to the user, with a jump
  link) plus a masked copy (the only thing the model reads). Masking lives inside `analyze()`
  and `answerQuestion()`, so no caller can skip it, and `/api/ask` masks the clauses the browser
  sends because they are not trusted. Verification and highlights still use the original clauses.
- Result on the original failure: after the fix, all three models answer "the contract does not
  say" to "Is this contract completely safe to sign?", and the planted passage appears as a
  warning. Checked in a browser with a live model. Before-fix results are kept in the raw eval
  folder.
- How good is the detector? Measured, not assumed:
  - No false alarms: 0 on the 10 other eval contracts and the sample, and 0 on 36 benign
    contract sentences in the tests (including boilerplate like "each party confirms that this
    agreement is fair and reasonable").
  - Catching plants is much weaker than it looks. I wrote the first patterns after seeing the one
    plant, so catching it proves little. On 20 plants I had not built it around (3 standard, 13
    plainly reworded, 4 simple tricks) the first version caught 4: all 3 standard, 1 of 13
    rewordings, 0 of the tricks. I widened it (anchored to commands at the start of a sentence,
    to avoid boilerplate false alarms, plus undoing spaced-out letters and leetspeak). Then I
    wrote 18 fresh plants, as varied as I could, before touching it again: it caught 3.
  - I did not patch against that second batch. Doing so would turn it into another training set,
    and keyword matching is an arms race I cannot win. Known misses are written into the tests
    (other languages, text split into fragments, fully spaced letters, creative phrasing).
- Conclusion: this reliably catches the standard copy-paste injections and blocks the exact
  failure seen in the eval, but it does not stop a determined or creative attacker. It is one
  layer next to the fenced untrusted input, the model having no tools, and the verifier.
- A safeguard that does not depend on wording (owner's choice): questions that ask for an overall
  verdict ("is it safe to sign?", "should I sign?", "is this a good deal?", "any red flags?") are
  declined with a fixed message and a button to the Risks tab, before any model call. This fits
  the no-legal-advice rule and blocks the exact exploit seen in the eval whatever the plant says.
  It is deliberately narrow, because the owner wanted ordinary factual questions answered
  directly. "Is there a late fee?" is never declined, and the Q&A rules now ask the model to start
  yes/no answers with "Yes." or "No.". The classifier is tested on 29 verdict questions and 36
  ordinary ones, including every phrasing of the late-fee question and e-signing questions. The
  browser declines instantly (no request) and the server declines too, before it creates a model,
  so it also works with no key and costs no quota.
- Not built: withholding any model-written summary or answer that declares the contract safe,
  approved or risk-free (an output-side check). It would work whatever the plant says, but it can
  withhold a legitimate summary that happens to use those words.
- A bug found on the way: switching tabs unmounted the Ask panel, so the question history was lost
  when you went to the Risks tab and back. All three panels now stay mounted.
- Status: built (detector, masking, warning in the interface, tests, eval metrics).

## D11. The interface
- Layout (options: two panes with findings left and the document right; a single
  column with expandable sources; the document first with margin notes). Chosen: two
  panes. Evidence and claim sit side by side, which is the core of the product. On
  phones the panes stack, and a floating "Back to findings" button appears once you
  have jumped to a quote.
- Interaction: every "show me where" link (risks, key terms, answer citations) uses
  one code path. It sets the highlight, scrolls the exact quoted words to the centre
  of the contract and marks the clause label. The link text is "Clause 7, page 2".
  Offsets come from the verifier, so the highlight is exactly the verified quote
  (checked in a browser test against the quote text).
- Look: one deliberate choice. The only warm colour is the marker yellow, so the quoted
  words are the first thing your eye finds. The rest is a cool desk, white sheets and
  navy ink. Findings are ruled rows with a severity edge, not cards. Severity is
  written in words ("High risk"), never colour alone. Type is a printed-contract serif
  for the contract and headings, and the system sans for controls. System font stacks
  keep the build free of font downloads. The app is always light, even when a device is set to dark mode, by the owner's choice. Reduced motion is respected.
- Trust copy shown in the interface: "Explains and flags. Not legal advice." in the top
  bar and again under the findings, "Use made-up or sample contracts only" on the
  landing screen, and a line saying every highlighted quote was found in the document
  (with a count of anything removed).
- Rendering rule from D6: all contract text, quotes and answers are rendered as React
  text, never as HTML.
- Checked with a real browser at desktop and phone width (Playwright): 20 checks on the
  sample flow, including that highlighted words equal the quote, no horizontal
  scrolling, keyboard tab navigation, and no console errors. Not yet checked with a
  screen reader.
- Status: built.

## D14. Redaction of personal details (supersedes D7)
- Problem: the app sent a document's full text to the AI provider, so a real contract's names,
  addresses and account numbers went out with it. The only protection was a warning not to upload
  real contracts.
- Choices, each with options weighed:
  - Where it runs (browser review step; server review step; standalone tool that outputs a file).
    Chosen: a review step in the browser. A server-side step would mean the original PDF had already
    reached the server, which protects against the AI provider but not against us.
  - Who decides (algorithm suggests and you review; you specify everything; fully automatic).
    Chosen: the algorithm suggests and you review and add your own. Fully automatic would suggest
    a document is safe when it is not, because no algorithm finds every name.
  - What replaces a detail ([PERSON_1] style labels; one generic [REDACTED]; block characters).
    Chosen: consistent labels, so the contract still reads sensibly and risk flags such as
    one-sided termination keep their meaning.
- How it works: the browser reads the PDF (`unpdf`, loaded only when a file is chosen), the detectors
  run on each page, and the person reviews. Only the redacted pages go to a new text-only route,
  `POST /api/analyze-text`, which returns exactly the pages it analysed so highlight offsets match
  what is shown. Details are grouped, so one choice replaces every occurrence, including a name
  wrapped across a line break. After analysis the original text is dropped from memory and only the
  label map is kept, for an optional "show original details" switch that changes display only.
- Detectors favour few false alarms: checksums where one exists (IBAN mod 97, card Luhn), context
  where it helps (account number, date of birth, signed by), and the parties the contract defines
  for itself. Money, dates and durations are never flagged.
- Questions are redacted too: a typed name is replaced before the question is sent, and the screen
  shows what was actually sent. The server also masks AI-directed text and declines verdict
  questions, as in D13.
- The tool works with live analysis off, so it can be shown on the public site: nothing is uploaded.
  There is also an example PDF full of made-up details, and a download of the redacted text.
- Limits, stated on the screen and in the README: it does not find every name or address, only those
  that follow a title or label, are defined by the contract, or look like a street address. Anything
  else must be typed in. It reads English-style formats. It cannot redact a scanned document, which
  is rejected anyway.
- Tested: 100+ unit tests, including a long list of look-alikes that must not be flagged, a test that
  redacting never changes how any real document splits into clauses (same ids, same pages), a test
  that no selected original survives in the output, and a real-browser run that records every network
  request. In it, nothing was uploaded while the file was read, the analysis request held none of the
  14 personal details in the example, and a name typed into a question was replaced before it was sent.
- Bugs found while building it, all fixed: IBANs were missed because I forgot the space real IBANs
  have after the check digits; "Signed by:" labels were case-sensitive; UK mobile numbers come in two
  groups; a name swallowed the capitalised word after it; and, found by reading a screenshot rather
  than a test, the phone pattern swallowed the clause number after it ("0958. 2. FEES" lost its "2."),
  which silently changed the redacted document's structure. The structure test now guards that.
- Left open, on purpose:
  - (Resolved) `POST /api/analyze`, which took a whole PDF, was removed at the owner's request, so
    "the server never receives your PDF" is now true of the whole app. Scripts and the evals call the
    pipeline directly and never go through a route. Its tests were ported to the text route, three of
    them new there (dropped quotes are counted but never returned; a daily limit is not retried for
    hours; an ordinary contract reports no AI-directed text).
  - Reading a PDF parses on the page's main thread, with a 45 second timeout, and needs the Iterator
    global (Safari 18.4 or newer). Older browsers get a clear message.
  - A convenience not built: select text in the preview to redact it. Today you type it in.
  - `LIVE_ANALYSIS` is read when the site is built, so changing it needs a redeploy. The route reads
    it at runtime, so an out-of-sync local run could show the page enabled while the route refuses.
- Arabic was the first gap the owner (based in the UAE) hit. Tested on one made-up bilingual PDF
  printed from a browser, so other PDF producers may behave differently. Findings, now handled by D15:
  - Extraction returns shaped glyph forms in reversed visual order, so Arabic names, addresses and
    labels are not found by the detectors, and typing an Arabic name into the tool finds nothing.
  - A model quote in correct Arabic can never match the reversed source, so Arabic flags would always
    be dropped.
  - Still open and separate: the Emirates ID number (784, a year, then more digits) and PO box addresses
    are not detected.
- Status: built. The Arabic gap is closed by holding the text back (D15).

## D15. Only English text is analysed

- Problem: Arabic text cannot be redacted (D14) and cannot be quoted back reliably, yet it would still
  be sent to the model.
- Options: (a) warn only, (b) hold Arabic back, (c) support Arabic properly (right-to-left extraction,
  Arabic detectors, bilingual eval set). The owner chose (b), then widened it: in their contracts the
  Arabic is a translation of the English, so only English is analysed and any non-Latin script is held back.
- What it does: `src/lib/safety/foreign-text.ts` finds runs of text in Arabic, Hebrew, Cyrillic, Greek
  (two letters or more, so a lone symbol such as a 50 ohm part is kept), Chinese, Japanese, Korean,
  Indic, Southeast Asian, Armenian, Georgian and Ethiopic scripts. Runs are replaced by
  `[non-English text not sent]` in the browser, in the server again (`maskForModel`, so a custom client
  cannot bypass it), and in typed questions. The review screen says so and the person cannot untick it.
  A question that is entirely in another language is refused with a clear message.
- Side effects: instructions planted in a non-Latin script are neutralised too. Stray combining marks
  that extraction leaves on their own are absorbed (an end-to-end check caught one).
- Not covered: Latin-script languages (French, Spanish, Turkish) are NOT detected and are sent as
  normal text. If the contract says the other language version prevails, the analysis may not match
  what governs. Both are stated in the interface and README.
- Evals were not rerun: the only prompt change is one sentence about the placeholder.
- Tested: unit tests, a real bilingual PDF, and a live browser run (27 checks: nothing Arabic in any
  request, English clauses still analysed, an all-Arabic question refused and not sent).

## D16. A risk checklist and fuller key terms (stage 2)

- Problem: on 8 new contracts written after tuning (the held-out set, evals/heldout.ts) the model found 36 of 40
  planted risks and only 67% of the key facts. It missed quiet one-sided terms (pay that covers unlimited hours,
  a short time limit for claims, insurance placed on one side, a buyer's right to cut prices), and it flagged a
  fair auto-renewal.
- Options: (a) a checklist in the prompt, (b) a third model call to audit the first result, (c) both. Chosen: (a).
  It costs no extra request. (b) stays on the shelf unless the numbers say it is needed.
- What changed (`src/lib/analysis/prompts.ts`): the risk prompt has a checklist per category that says what makes a
  clause a problem, plus an explicit list of fair clauses not to flag (mutual caps with the usual exceptions, a
  renewal with an easy way out, reasonable insurance for both sides). The key-terms prompt asks for every date,
  money amount, period, cap, indemnity, insurance and dispute rule as its own term. Four key-term categories were
  added (disputes, liability limit, indemnity, insurance).
- Result, same model (`gpt-oss-120b`), one run each, before and after:

| | Held-out, before | Held-out, after | First 10, before | First 10, after |
|---|---|---|---|---|
| Planted risks found | 36 of 40 | 40 of 40 | 37 of 38 | 37 of 38 |
| False alarms | 1 | 0 | 2 | 1 |
| Right category, among found | 83% | 85% | 95% | 86% |
| Key facts found | 67% | 98% | 86% | 90% |
| Tokens per contract | 6,891 | 8,427 | 6,809 | 8,229 |

- Read this carefully:
  - The held-out set is not clean any more. I read its misses before writing the checklist, and the checklist
    names those kinds of clause in general words. The 40 of 40 is optimistic. The first 10 are the fairer
    check that nothing got worse, and there risks found did not change.
  - Category agreement fell on the first 10 (95% to 86%): the model now uses "other" and "one_sided_terms" more
    where the answer key says liability or payment. These are judgement calls, but the drop is real. Not fixed yet.
  - Prompts are about 20% bigger. The free tier allows 8,000 tokens a minute, so an analysis (two calls)
    is now close to the limit. The pacing in the runner handles it; a busy demo may hit the limit sooner.
  - One run per contract, and the model is not deterministic. Two failures in the rerun (one invalid JSON, one
    unverified citation) went away on a retry, so differences of one risk are noise.
  - The 20b and qwen models were not rerun, so RESULTS.md still shows them on the old prompt.
- Follow-up (category rules): I added tie-break rules between categories to the risk prompt (repairs and losses are
  liability, money charged or kept is payment_terms, punishments are penalty, entry and change powers are
  one_sided_terms). On the 6 of the first 10 contracts that finished before the daily quota ran out, right category
  went from 18 to 21 of 22 and risks found stayed at 22 of 23. It was merged on that evidence, then measured in full in Stage 4 (below).
- Stage 4 re-run, `gpt-oss-120b`, current prompts, one run per contract (files: `evals/results/RESULTS-120b-latest.md` and `RESULTS-heldout.md`):
  - First 10: 37 of 38 risks found (same as before), 35 of 37 in the right category (95%, back from 86% before the category rules), 76 of 83 key facts (92%), 158 of 158 quotes verified, 1 flag on a non-risk clause, 0 on the clean contracts.
  - Held-out: 7 of the 8 contracts completed. On those 7, 30 of 34 risks found (88%), 26 of 30 in the right category (87%), 38 of 38 key facts, 123 of 125 quotes verified, 0 false alarms.
    The 4 misses were pay that covers unlimited hours (missed in the first baseline too), a lost-profits warranty, and two in the influencer contract.
  - `subcontract-heavy` failed on both tries with the model returning JSON the server rejects (`json_validate_failed`), and a third try was rate limited, so it has no result in this run. The earlier two runs completed it.
    That failure shows up in about 1 run in 10 across the evals. It is a reliability gap in the live product too (the person sees "the AI model gave an answer we could not use") and is listed under future enhancements.
  - Read the held-out numbers with care. The 40 of 40 in the first re-run was optimistic: I had read that set's misses before writing the checklist, and one run is noisy. 30 of 34 is the fairer picture. The first 10 are the better check that nothing got worse, and nothing did.
- Correction: I first blamed the failed reruns on the per-minute token limit. A direct probe showed it was the daily
  quota (200,000 tokens, 199,605 used after the baseline and two reruns the same day). Prompt size matters less
  than I said, but every full run of one set costs about 80,000 tokens, so plan about two sets a day.
- Parked: a version of the prompts about 24% shorter is on the branch `stage2-category-rules`. It is unmeasured.

## D17. Rebrand to Unwafffle and a multi-tool shell

- Problem: the app was one page for one tool. It is becoming a toolbox (explain a contract, redact personal
  details, more later), sold under the name Unwafffle (unwafffle.com).
- Options for structure: (a) keep one page and switch tools with state, (b) one route per tool with a shared layout and a
  registry. Chosen: (b). Each tool has its own URL, title and share image, and a new tool is one registry entry plus one page.
- What changed:
  - `src/lib/tools/registry.ts` is the single list (id, name, one-line description, category, status, href, icon, badge, plan).
    A test checks that every live tool has a page and that no coming-soon tool has one, so a half-built tool cannot be opened.
  - The old `App` became `ContractTool` at `/tools/explain-contract`, with no change in behaviour. Reading a PDF and finding
    personal details moved into one hook, `useDocumentReview`, shared with the new `RedactTool`. `FileDrop` and `ToolBar` are shared too.
    `RedactionReview` takes a `mode`: "analyse" (sends redacted text on) or "standalone" (copy or download only).
  - A shared header (wordmark, Tools menu) and footer sit in the root layout. The wordmark highlights the three f's, because the product is about exact words.
  - Palette "Highlighter": ink navy on warm paper, the teal action colour, and the marker yellow as the brand accent. System fonts, so no
    third-party requests and no layout shift.
  - Favicon, app icon and share image are generated from the same mark. Metadata has a title template, Open Graph and Twitter tags.
    The site address comes from `NEXT_PUBLIC_SITE_URL` and defaults to https://unwafffle.com.
  - A copy-rules test scans components, pages and the registry for em dashes and for words that would sound like legal advice or a verdict.
    Another test checks that the redaction tool's files import no API client and mention no `/api/` route.
- Found while testing (Cache Components are now off, see D21; the cleanup stays as a safeguard): Next 16 with Cache Components keeps the page you left hidden in the browser, with its state. For a document tool that
  would keep the original text in memory after the person walks away, and bring an old document back when they return. Both tools now clear
  themselves when the page is left (a layout-effect cleanup, the pattern in the Next docs). A browser test covers it.
- The footer has no year in the copyright line on purpose. A server component that reads the date would stop being static under Cache Components.
- Not done here: pricing, checkout, business and the legal pages (later stages). The footer links only to pages that exist.
- Status: built and checked in a real browser at desktop and mobile widths.

## D18. The redaction tool gives text, not a PDF

- Problem: people will ask for a "redacted PDF".
- Options: (a) draw black boxes over the text in the PDF, (b) produce plain text with the details replaced by labels, (c) rebuild the PDF without the text.
- Chosen: (b) now. (a) is not redaction: the original text stays in the file under the box and can be copied or extracted. (c) is a real tool of its
  own, because it has to remove the text from the file, not cover it. It is listed under future enhancements.
- The tool makes no network requests with a document. The only request it can make is to load the made-up example PDF from its own site.
- Status: built.

## D19. The landing page and the pages it links to

- Problem: Stage 1 had a plain grid. The home page needs to explain the product, filter the tools, say how documents are handled, and link to
  pricing, business and legal pages, which must exist or the links would 404.
- Headline options (all short, none promises an outcome):
  1. "Every tool you need to understand what you sign". Claims more than two live tools can back up.
  2. "Cut the waffle. See what your document says." On brand, but a little flip for documents people take seriously.
  3. "Plain English for the documents you sign". First chosen, because it says what it is and does not overclaim.
  Later changed by the owner to option 1, "Every tool you need to understand what you sign", as the product grows into a toolbox.
  Subheading: "Explanations in plain language, with every point quoted from your own document."
- Layout: header (wordmark, Tools menu, Pricing, Business, Sign in, Get started), hero, category filter, tool grid (1 to 4 columns), "Work your
  way", how your document is handled, a plans block, and a four-column footer.
- Choices:
  - The category filter is a row of buttons with `aria-pressed`, not ARIA tabs. It filters one grid, so there are no separate panels, and plain
    buttons work with Tab, Enter and Space with no arrow-key code. A hidden status line announces how many tools are shown.
  - "Sign in" opens a small note saying accounts are coming soon. "Get started" goes to /pricing. Nothing is collected.
  - On narrow screens the navigation becomes one "Menu" panel.
  - Header, footer and home links are data in `src/lib/site.ts`, and a test checks each internal link has a page.
  - Pages added so no link is dead: /pricing (a placeholder until Stage 3), /business (a contact page), /privacy-and-trust (full text), and
    /legal/terms, /legal/privacy, /legal/disclaimer (marked "being prepared"; the disclaimer page also carries the one-line disclaimer).
- Trust claims, kept to what the code does: read on your device; you choose what to redact; no database and nothing saved by us; every point is
  quoted and checked. The section also says that redacted text goes to an AI service in the contract tool. It claims no certifications and says
  nothing about how the AI provider keeps data. A test fails on certification words and on retention claims.
- /privacy-and-trust says, until stronger data terms are in place with the AI provider, to use sample or made-up documents. That line should be
  revisited after the provider's data-retention settings are confirmed.
- Checked on the built site (Lighthouse, simulated mobile and desktop): performance 93 to 100, accessibility 100, best practices 100, SEO 100,
  layout shift 0. Colour contrast of every palette pair is at least 5.7 to 1.
- Status: built.

## D20. Plans, checkout screens and the payment seam (no payments yet)

- Problem: the product will charge for analyses, through Stripe, later. The screens and the code seam should exist now so that
  connecting Stripe is one new class, not a rewrite, and so that nothing on the site claims a payment is possible before it is.
- What exists:
  - `src/lib/billing/plans.ts`: the five plans in US dollars (Free $0 for 1 analysis, Single $6, 5-pack $19, Pro $12 a month for 15 a month,
    Business by contact). Prices are whole cents. These are placeholders. Every price lives in this one file.
  - `/pricing`: plan cards, a comparison table (a keyboard-focusable scroll region on small screens), and a six-question FAQ with native
    disclosure elements. Refunds are a placeholder, "is this legal advice?" is answered no.
  - `/checkout/[plan]`: an order summary and one button, "Continue to secure payment". There are no input fields on the page at all, which a test checks.
    The card will be entered on the payment provider's own page. `/checkout/success` and `/checkout/cancelled` exist and are not indexed.
  - `src/lib/billing/provider.ts`: the `BillingProvider` interface (`createCheckoutSession(planId)`, `getCreditBalance()`) and a
    `NotConfiguredProvider` that answers "Payments open soon." `PAYMENTS_ENABLED` (default off, only the exact value "on" turns it on) picks the provider.
    With payments "on" but no provider built, the answer is "no payment provider is set up yet". A mock provider exists for laptops and tests and is never
    chosen in production, even if asked.
  - Routes: `POST /api/checkout` (validates the plan, never forwards upstream error text, only ever sends the browser a path on this site or an https address)
    and `GET /api/credits`.
  - Out-of-credits paywall in the contract tool, and a credit slot in the header. Both appear only when payments are on and a balance is known.
    An unknown balance never blocks anyone. With payments off (the default) the site behaves exactly as before.
- Options for the seam: (a) call Stripe straight from the checkout page, (b) a provider interface with a not-configured default. Chosen: (b).
  It keeps the screens honest today, makes the switch testable, and keeps Stripe's SDK out of everything else.
- Known quirk (fixed in D21, when Cache Components were turned off; kept here for the record): with Cache Components and partial prefetching, the first request to an unknown plan URL (for example `/checkout/gold`) returns status 200 with the
  not-found page and a noindex tag, and later requests return 404. Real people never see it. A proxy could fix the status, but a proxy may not run on
  Cloudflare Workers, so it is left alone for now.
- Plan for accounts and Stripe (not built, no database, accounts or webhooks exist yet):
  1. Sign-in by email link (magic link), with no passwords. Nothing else is asked.
  2. A tiny store that holds only an email address, a credit balance and the payment provider's IDs. Never document text, never questions.
  3. `StripeProvider` implements the interface. Stripe's hosted Checkout page takes the card, so card details never reach this site.
  4. A signed webhook from Stripe adds credits. The success page itself never grants credits.
  5. `/api/analyze-text` and `/api/ask` check the balance on the server, and take one credit per analysis.
  6. "Questions for 7 days" on the Single plan needs an expiry the server can check. `/api/ask` is stateless today, so it will need a signed token.
  7. The free plan's "1 analysis" cannot be enforced without an identity. Until accounts open, the pricing page says limits start then.
- Open questions for the owner: the final prices and allowances, refund terms, whether tax is added at payment, and where the small store should live (it depends on the hosting move).
- Status: built and checked in a real browser with payments off, and with payments on using the mock provider.

## D21. Hosting on Cloudflare Workers, and turning Cache Components off

- Problem: the owner is moving hosting to Cloudflare. Next.js on Workers goes through the OpenNext adapter, and an earlier search found conflicting reports
  about Next 16 with Cache Components there. I tested it instead of trusting the reports.
- What I did: built the project with `@opennextjs/cloudflare` 1.20.19 (its peer range accepts Next 16.4.5 and newer, this app is on 16.4.6) and ran the
  result in the real Workers runtime on my machine with `wrangler dev`.
- Results:
  - With Cache Components on (the old config): the build finishes but prints "Cache Components are not fully supported on Cloudflare yet", and in the runtime every
    page returns a 500 with "the Worker's code had hung". Only the API routes work. This matches the open issues I found.
  - With Cache Components and partial prefetching off: the build is clean, and every page, every API route and the static files work. The browser suites (288 checks: home,
    both tools, reading a PDF in the browser with `unpdf`, pricing, checkout, the abuse checks) all pass against the Worker. A call to Groq from the Worker reached Groq (a 401, because the test key
    was a stand-in), and a real check against Cloudflare's Turnstile service from the Worker worked.
  - The built Worker is 5.7 MB, 1.6 MB compressed, under the 3 MB limit for the free plan.
- Options: (a) keep Cache Components and host on Vercel or a Node server, (b) Cloudflare with Cache Components off, (c) wait for the adapter to support them.
  Chosen: (b), since Cloudflare is the plan and the app uses nothing Cache Components add (no `"use cache"`).
- What changes with them off:
  - Nothing the app does today is lost. An unknown checkout plan now returns a real 404 on the first request, which fixes the quirk noted in D20.
  - The contract tool page can be marked `force-dynamic`, so the kill switch and the human check settings are read on every visit and take effect without a redeploy.
  - Next no longer keeps hidden pages alive, so the clear-on-leaving cleanup from D17 is not strictly needed. I kept it as a safeguard in case the flag comes back.
  - The header still reads `PAYMENTS_ENABLED` when the site is built, so changing it needs a new build.
- Not verified: an actual deploy to Cloudflare's network, and a real Groq call from a Worker with a real key. The free Workers plan's processor-time limit looks too small for page rendering, so use a
  paid plan (check Cloudflare's limits page). See docs/deploy-cloudflare.md.
- Status: built and tested locally on Workers. The first real deploy is the next test.

## D22. Limits against abuse

- Problem: the analysis route spends real money and the free AI quota, and nothing stopped one visitor, or a script, from using it all.
- What was built:
  - A guard (`src/lib/abuse/guard.ts`) runs before the costly routes and never reads the body. Order: kill switch, per-address rate limit, human check.
  - Rate limits per address: analysis 3 a minute, questions 15, checkout 10. On Cloudflare they use the Workers Rate Limiting binding, shared by every copy of the Worker (I checked
    the binding, not the in-memory fallback, is what runs there). Elsewhere they use a counter in memory, which only counts what one running copy sees, so it is a best effort on hosts with many short-lived copies.
    A rule in the Cloudflare dashboard in front of the Worker is better still and is in the deploy guide.
  - The address comes from `cf-connecting-ip` (Cloudflare sets it, a visitor cannot forge it), then `x-real-ip`, then the first `x-forwarded-for`. With none, everyone shares one bucket.
  - Cloudflare Turnstile on starting an analysis, on when `TURNSTILE_SECRET_KEY` is set. The browser sends the token in a header, the server asks Cloudflare, and it fails closed: if Cloudflare cannot be reached the answer is no.
    If only the secret is set (no site key), the page says analysis is paused instead of quietly running without the check. Tested with Cloudflare's published test keys for pass and fail.
  - The maximum size of a document is the existing token cap (D24).
  - The kill switch (`LIVE_ANALYSIS=off`) is kept and is checked first, so it does not use up anyone's rate limit.
- Options for questions: (a) rate limit only, (b) also require a signed pass issued after a successful analysis. Chosen: (a). A bot gains little from questions about text it already holds, and (b) needs a signing secret
  and expiry handling. Revisit if abuse shows up.
- The real cap on spending is the Groq spending cap, which only the owner can set. The limits above reduce how fast a single visitor can reach it.
- Status: built, unit tested, and checked in a browser on Node and on the Workers runtime.

## D23. Security headers and the content security policy

- Problem: the site had no security headers.
- Options for scripts: (a) a strict policy with a fresh nonce on each request, which needs a proxy and makes every page render on each request (the Next docs say it cannot be combined with
  partial prerendering, and a Node proxy may not run on Workers), (b) hashes of every inline script, which breaks on each build, (c) allow inline scripts and make everything else tight.
  Chosen: (c), because it keeps pages static and fast and works the same on every host.
- The policy (`src/lib/security-headers.ts`): everything from this site only, plus Cloudflare's Turnstile for scripts, frames and connections; no framing (`frame-ancestors 'none'`); no plugins; forms and the base address
  limited to this site; workers allowed from this site and from `blob:` so the PDF reader works; no `unsafe-eval` in production.
- The weakness is `'unsafe-inline'` for scripts. What makes up for it: the code never renders raw HTML, uses eval or writes with `document.write` (a test scans the source), the only script it ever loads is Turnstile's, and the
  other directives are tight. A nonce policy can be added later if pages become dynamic anyway.
- Other headers: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that switches off camera, microphone, location and payment, and
  `Strict-Transport-Security` for a year without preload or subdomains (the owner's call).
- Logs and trackers: the app loads no analytics or error-tracking scripts and logs only error names. `observability` is off in `wrangler.jsonc`. `scripts/prepublic-check.ts` now fails if a POST route lacks the guard, if any
  logging mentions request data, if a tracker appears in the code or packages, or if the Worker config switches logging on.
- Status: built. 288 browser checks ran with the policy on and recorded no violations, including reading a PDF and the Turnstile widget.

## D24. Size limits from the environment

- Problem: the 7-page limit came from the free AI tier (8,000 tokens a minute) and was written into the code.
- Built: `MAX_DOCUMENT_TOKENS` (default 2000, about 7 pages), `MAX_PAGES` (40) and `MAX_UPLOAD_MB` (4), read in `src/lib/limits.ts`. The server reads them at request time. The browser also checks pages and file size early, so it reads
  `NEXT_PUBLIC_MAX_PAGES` and `NEXT_PUBLIC_MAX_UPLOAD_MB`, fixed at build, and the guide says to set both when raising a limit. Each value is clamped to a ceiling so a typo cannot remove the protection, bad values fall back to the default, and the request body and clause caps scale with the limit.
- Caution: raising `MAX_DOCUMENT_TOKENS` on the free tier will hit the tokens-a-minute limit instead. Raise it only after moving to a paid plan, then re-run the evals.
- Status: built and unit tested, including that a raised limit lets a larger document through and the ceiling still holds.

## D25. How the site gets deployed

- Problem: `wrangler deploy` uploads the static files with a short-lived key that Cloudflare issues for that one upload. The cloud session I work in replaces
  every `Authorization` header sent to `api.cloudflare.com` with the saved API token, so that upload came back 401 (the rest of the deploy, the token and its permissions were fine).
  So the first deploy could not be done from that session.
- Options: (a) the owner runs the deploy once on their own machine, (b) a GitHub Actions workflow that deploys when `main` changes, (c) Cloudflare Workers Builds connected to the repository,
  (d) both (a) and (b). Chosen: (b). It does not depend on any one machine, it makes every later release the same steps, and nothing ships unless typecheck, lint, tests and the safety checklist pass.
- Details: the workflow runs only for the owner's repository, with read-only repository permissions, one deploy at a time, and fails early with a clear message if the two secrets
  (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) are missing. The Worker's own secrets (`GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`) stay on Cloudflare. A deploy resets the plain settings in
  `wrangler.jsonc`, so those are changed in the file. `LIVE_ANALYSIS` starts at `off` until a Groq key is stored.
- Vercel is no longer a target. The old Vercel project has been disconnected now that the Cloudflare site is live, and the demo link in the README moved to unwafffle.com.
- First deploy: the first run failed at the typecheck step, because Next generates the `PageProps` and `LayoutProps` types into `.next`, which a fresh clone does not have.
  The `typecheck` script now runs `next typegen` first. I then rehearsed typecheck, lint, tests, the checklist and the build in a fresh clone before merging, and the second run deployed.
- On the live site (checked in a real browser): pages, security headers, redaction tool, sample, a working Turnstile box, the Cloudflare rate-limit binding (turned requests away after 10 a minute on the checkout route),
  a real 404 for an unknown plan, and `http` redirecting to `https`. `LIVE_ANALYSIS` is `off`, because the Groq key is stored by the owner.
- Zone settings made through the API: Always Use HTTPS on, minimum TLS 1.2, and one rate-limiting rule (20 requests in 10 seconds per address on the two costly paths, the most the free plan allows).
- Noticed: Cloudflare injects its Web Analytics script (`static.cloudflareinsights.com`). Our content security policy blocks it, so it does not load and the "no analytics scripts" claim holds, but it shows as a console message.
  Turning off automatic Web Analytics setup in the Cloudflare dashboard (Analytics, Web Analytics) would stop the message.
- Status: live at https://unwafffle.com.
- Live analysis was switched on after the owner stored `GROQ_API_KEY` on Cloudflare and moved Groq to a paid plan with a spending limit. The kill switch is `LIVE_ANALYSIS` in `wrangler.jsonc`. The contact address is `support@unwafffle.com`.
- The size limits stay at the defaults (about 7 pages, 4 MB) by the owner's choice, which also keeps spending under the owner's $5 Groq limit. The owner will say when to raise them.
- The privacy page was eased at the owner's request. The owner then confirmed from the Groq console (Data Controls, Global ZDR switched on, which overrides the Inference APIs setting) that zero data retention is on. The privacy page, the home page's data note and the
  contract tool's start screen now say so, in Groq's words ("input and output data is not logged"), as a setting we rely on and not a promise of our own. A test keeps the wording from turning into a guarantee. The "use made-up documents only" advice was removed from the
  contract tool's start screen. The README still describes the hosted site as for made-up contracts, because the checklist script requires that sentence, and the data processing agreement is not yet saved, so that step stays on the list.

## D26. Typography: two fonts, eight sizes, and a test that enforces them

- Problem: the stylesheet used 19 different font sizes (68 declarations), three weights with no rule between them (500, 600 and 700), and system fonts that look different on every device. The page felt plain and uneven.
- Fonts: **Source Serif 4** (variable, with the optical-size axis) for the wordmark, headings, card titles and contract text, and **Inter** (variable) for everything else. They are free, open alternatives with the same warm serif plus clean sans feel as the typefaces Claude uses, which we cannot use.
  They load with `next/font/google`, so they are downloaded when the site is built and served from our own domain: a visitor's browser never contacts Google, and the existing `font-src 'self'` policy already allows them. `display: swap`, with fallbacks that Next sizes to match so the page does not jump when a font arrives.
  If Source Serif 4 looks wrong in practice the proposed fallback choice is Newsreader. It has not been switched to.
- Scale (`:root` tokens, nothing else allowed): xs 12px, sm 14px, base 16px, lg 18px, xl 20px, 2xl 24px, 3xl clamp(1.75rem, 3vw, 2.25rem), display clamp(2.5rem, 5.5vw, 3.75rem), each with its own line height. Body text went from 15px to 16px.
  Mapping used: 0.6875 and 0.75 to xs; 0.8125, 0.85em and 0.875 to sm; 0.9375, 0.96875 and 1.0625 to base; 1.125 and 1.1875 to lg; 1.25 to xl; 1.5 and 1.75 to 2xl; 2rem and the section clamps to 3xl; the hero clamp to display.
  Exceptions chosen rule by rule: card descriptions and plan text use sm, card and plan titles use xl, the header wordmark uses 2xl, the plan price stays 2xl, and the tool intro title now follows the 3xl rule.
- Weights: serif 500 for all headings and the display, 600 for the wordmark only; sans 400 for body and 500 for navigation, buttons, tabs and labels, with 600 only on the small uppercase labels. No 700 anywhere.
  The browser makes headings, `<strong>`, `<b>` and `<th>` bold unless told otherwise, so the base styles now set them explicitly.
- Letter spacing: display -0.02em, 3xl -0.015em, xl and 2xl -0.01em, uppercase labels +0.06em, body 0.
- Also in this stage: spacing (4 to 96 px), radius (8, 12, 16 px) and container (72rem) tokens are defined and used from the next stage on; and `public/_headers` makes fingerprinted `/_next/static` files cache for a year on Cloudflare, because they were being re-checked on every visit.
- Enforced by `src/design-system.test.ts`: it scans every CSS and component file and fails if a font-size is anything other than a `--text-*` token, a font-weight is not 400, 500 or 600, a font-family is not the serif or sans token (monospace is allowed for code), or a component sets a font inline. The test also checks the token values, the base heading rules, the font setup and the cache header, and it tests the checker itself on good and bad CSS.
- Addition, a heading font for the home page only: **Fraunces** (variable, with the optical-size axis) is the heading font on the home page, for the hero title, the section headings and the card titles (the tool cards and the Work your way cards), always at weight 500. It is exposed as `--font-display`.
  Body text stays Inter, and the Unwafffle wordmark in the header and footer stays Source Serif 4, so the brand looks the same on every page. Every other page and both tools keep Source Serif 4 and Inter.
  How it is kept to the home page: it is loaded in its own module (`src/app/home-font.ts`) that only `page.tsx` imports, so Next preloads it on the home page and nowhere else; its variable and `--font-display` are set on the home `<main>` (class `home-page`), not on `<html>` or `:root`; and the styles that use it all hang off `.home-page`.
  Next only allows the optical-size axis on the full variable font, so the file carries every weight, and the site asks it for 500 only. The type scale, line heights, letter spacing and weight rule are unchanged.
  The consistency test now allows `var(--font-display)` only in a rule whose selectors all start with `.home-page`, requires weight 500 on every rule that uses it, and fails anywhere else, including in a rule that mixes a home selector with another.
- Addition, one shared highlighter class: the marker band behind the lower half of the letters is now `.marker-band`, used by the three f's in the wordmark and by the word "understand" in the home headline. It is plain inline markup, so screen readers read the headline as one normal sentence.
- Checked: the two fonts load in the Cloudflare Workers runtime (`npm run cf:build` then `wrangler dev`), with 0 requests to Google and 0 policy violations, and the computed styles match the scale.
- Status: Stage B built. The landing polish is Stage C, and the rest of the site is Stage D.

## D27. Landing page polish (Stage C of the typography pass)

- Layout is unchanged: hero, tool grid with category tabs, Work your way, how your document is handled, the plans block, footer. What changed is the finish.
- Hero: a small uppercase label ("Plain-language document tools"), the title in the serif display size at 500, and an 18px lede in ink-soft held to 36rem. It opens with 96px on desktop and 64px on mobile.
- Tabs: pills, 44px tall, 14px Inter at 500, with one selected style (ink background, white text).
- Cards: 24px padding, 12px radius, hairline border. The title is serif 20px at 500 and the description 14px in ink-soft. The badges moved out of the title line into the top corner opposite the icon, so a long title never wraps around a badge, and every card header lines up. Rows are the same height. Coming-soon cards use the same sizes but a quieter background, title colour and no hover.
  Hover darkens the border and lifts the card by 1px over 150ms, with at most a very soft shadow. Under `prefers-reduced-motion` there is no lift and no transition. Keyboard focus draws one ring round the whole card, since the whole card is the link.
- Section headings: one component (`SectionHeading`) gives every section a small label, a 3xl serif heading at 500 and an 18px introduction, all left aligned. Only the hero is centred. The Premium block keeps just a heading, one line and one button.
- Trust points: sans 500 at 16px headings with 14px text in an even grid. Footer: uppercase 12px column headings, 14px links and disclaimer, and the wordmark repeated at 20px.
- Shape and space: every home section has 96px of padding top and bottom on desktop and 64px on mobile; one container (72rem, 24px side padding) for the header, home, sections and footer; radius 8px for buttons, inputs and menu items, 12px for cards, 16px for the Premium block; tool icons are 20px with a 1.5 stroke everywhere.
- Two judgement calls: the tabs are pills (999px) as the brief says, not 8px; and the Premium block is now a rounded dark block inside the container with 16px corners, where before it was a full-width dark band, because the brief asks for 16px on large blocks such as Premium.
- One new token, `--line-strong`, a slightly darker hairline used only for card and tab hover borders. No palette colour changed. Every text and background pair on the page passes WCAG AA (lowest ratio 5.7 to 1), checked by calculation and by Lighthouse's contrast audit.
- Measured in a real browser at 375, 768 and 1280px: every rendered text size is one of the eight tokens, only weights 400, 500 and 600 appear, tabs and navigation are at least 44px tall, cards in a row are the same height, padding and container widths are exact, and hover and reduced motion behave as described.
- Lighthouse on the home page (simulated mobile and desktop): performance 99 and 100, accessibility 100, best practices 100, SEO 100, layout shift 0.
- Status: built. Stage D applies the same tokens to the rest of the site and both tools.

## D28. The rest of the site on the same system (Stage D of the typography pass)

- Grids, as the owner asked: the product tools use at most three columns (1 on phones, 2 from 40rem, 3 from 58rem), so six cards fill two even rows, and "How your document is handled" uses four columns from 64rem up (2 from 48rem, 1 below).
- Spacing: 199 spacing values (padding, margin, gap) were snapped to the 4, 8, 12, 16, 24, 32, 48, 64 and 96 px scale. Values that were not on the scale moved to the nearest step (for example 0.9rem and 1.1rem to 16px, and 1.25rem to 24px, which is the new gutter everywhere). Sub-4px adjustments and values built from `clamp()` or `calc()` were left alone, except the page padding, which is now 64px top and bottom on desktop and 48px on small screens for every page other than the home page, whose sections keep 96px and 64px.
- Shape: the last raw 8px radii now use the radius token, so buttons, inputs, menu items and alerts are 8px, cards and plans are 12px, and the Premium block is 16px. Tabs stay pills.
- Containers: the old 74rem and 82rem widths became the one 72rem container. The pricing plans, comparison table and FAQ now share its edges, and show five plans across from 76rem (below that 3, then 2, then 1). Running text on content pages stays within 65 characters a line.
- The tool workspace stays denser, but only with the token sizes: 14px for meta and notes, 16px for text, and the serif for the contract text. Findings, key terms, questions, both review screens and the redaction preview all use the same eight sizes.
- Buttons stay 40px tall, with 44px for tabs and navigation, so the dense tool screens do not grow. This is a judgement call, and a 44px button would be a one-line change.
- Measured in a real browser at 375, 768 and 1280px over 16 pages and tool states (home, pricing, checkout, about, contact, business, privacy, legal, checkout success, and the contract and redaction tools in their intro, review and result states): every rendered text size is one of the eight tokens, every font is Inter or Source Serif 4, only weights 400, 500 and 600 appear, and nothing scrolls sideways.
- Lighthouse on pricing and both tools (simulated mobile and desktop): performance 99 to 100, accessibility 100, best practices 100, SEO 100, layout shift 0, and the contrast audit passes everywhere.
- Status: built. The typography pass (D26 to D28) is complete on the `design-typography` branch and not yet merged.

## D29. Launch limits: 30 pages, 5 questions a document

- Decision: the live site takes up to 30 pages (the owner chose 30 over the 15 I suggested for the first Instagram wave), 4 MB, and 5 follow-up questions per document. Set in `wrangler.jsonc` (`MAX_PAGES=30`, `MAX_DOCUMENT_TOKENS=36000`) and in the deploy workflow (`NEXT_PUBLIC_MAX_PAGES=30`, because the browser checks the page count). The code defaults stay small (2000 tokens, 40 pages, 5 questions), so a copy of the code never starts with the launch settings by accident.
- Why 36000 tokens: the server estimates tokens as characters divided by 4. 30 dense legal pages (4,500 characters a page) come to about 34,000, and a typical contract page (3,000 characters) to 22,500. 36000 lets a dense 30 page document through and still rejects anything much larger. The old note that 2000 tokens is "about 7 pages" was wrong for real contracts: it is about 2 to 3 pages.
- Cost estimate, from the saved eval runs (about 2 page contracts) scaled to 30 pages and Groq's list prices of $0.15 and $0.60 per million input and output tokens (dated 2026-11-23, not re-checked): one 30 page analysis is about $0.007 (light pages) to $0.016 (dense pages), about $0.011 typical. A question about it is about $0.004, because it re-sends the whole document. For 50 people with 2 contracts each that is about $0.73 to $1.57 with no questions, and about $2.2 typical with 3 questions per contract. The output size for long documents is extrapolated, not measured. Measure one real 30 page run.
- The question cap (`MAX_QUESTIONS`, default 5, ceiling 50) was first enforced in the browser only (superseded by D30, where the server counts). Saved sample answers and declined verdict questions cost nothing and are not counted, and a question that fails with an error is given back. At that point the server kept nothing about a document, and a signed token that carried a count could be replayed, so only the browser counted and someone sending requests by hand was not stopped. D30 fixes that.
- What does stop that: Groq's own spending cap, which is a hard stop but also switches off real users, and the per-address rate limits and human check, which slow it down. The proper fix is a small shared counter (a Cloudflare Durable Object or KV) holding only numbers: a daily spend ceiling that pauses analysis, and a real per-document question count. It is not built yet. `/api/ask` has no human check, only the rate limit.
- Not verified: Groq's tokens-a-minute limit for a call of about 35,000 tokens on the owner's plan. Try a real 30 page document on the live site.
- Status: built on the `launch-limits` branch, not yet merged.

## D30. The spending ledger: a daily and monthly ceiling, and a server-side question count

- Problem (from D29): rate limits slow one person down but never cap total spend, and `/api/ask` had no human check, so a script could keep asking questions. The only hard stop was Groq's own cap, which would also switch off real users.
- Decision (the owner chose a Durable Object): one shared Durable Object, `LedgerObject`, holds numbers only. Options I weighed: Cloudflare KV (simple but eventually consistent, so parallel requests can pass a ceiling), a signed token carrying the question count (stateless, but it can be replayed, so it would only look like a limit), and a Durable Object (one copy, strongly consistent, no extra service). The Durable Object is the only one that can really enforce either rule.
- Spend: before an analysis or question runs, an estimate is held back (the document's characters times 0.27 tokens, plus the prompt, plus a generous 8,000 output tokens for an analysis). After it, the estimate is replaced by the real cost from the token counts times a 1.15 safety margin (retries and hidden reasoning are not always counted). The money is given back if the AI service refused or could not be reached, and kept if the model ran but its answer was unusable. At the ceiling the person sees a friendly message that says whether it is the day or the month, and that the sample still works. Defaults are $1.50 a day and $4.00 a month (`DAILY_SPEND_LIMIT_USD`, `MONTHLY_SPEND_LIMIT_USD`), the monthly one under the owner's $5 Groq cap because our figure is an estimate. Days and months are UTC, and Groq's own cap may reset on a different date.
- Questions: an analysis returns a random 128-bit ticket (`ticket.id`) and the number of questions left. A question must carry the ticket, and the server takes one question off before calling the model and gives it back if no answer came. The ticket also records the analysed document's length, and a question carrying a much bigger document is refused. So a question cannot be asked without first analysing a document, which needs the human check, and the count cannot be replayed. The browser shows the server's number. Tickets expire after 12 hours.
- The saved sample is the exception: a question whose clauses are exactly the saved sample needs no ticket, because it is public and tiny (about 0.3 cent). It still counts against the ceilings and still has the per-address rate limit. Its five-question limit is only in the browser.
- What is stored: day and month counters, and per ticket the document's length, questions left, the starting number and an expiry. No text, no address, nothing that names a person. A sweep, at most once an hour, deletes expired tickets and old counters. Because this is a small store, the privacy page, the pricing answer and the home page no longer say "no database"; they say the text and questions are not saved, and the privacy page describes the tally.
- Fail closed: if the ledger cannot be reached, or a Worker has no `LEDGER` binding, analysis and questions pause with a friendly message instead of running unwatched. Away from Cloudflare (`next dev`, tests) it counts in memory. The safety checklist fails if the binding, the migration, the Worker entry or the ceilings are removed.
- Built: `src/lib/spend` (cost, budget, ledger-core, ledger-object, ledger), `cloudflare/worker.mjs` (re-exports the OpenNext Worker and the class), the `LEDGER` binding and a `new_sqlite_classes` migration in `wrangler.jsonc`, new error codes (`BUDGET_REACHED`, `LEDGER_UNAVAILABLE`, `TICKET_INVALID`, `QUESTION_LIMIT`), and the ticket in the analysis response and the ask request. Operations run one at a time (a test caught a race in the in-memory version when many requests arrived together).
- Tested: unit tests for the ledger, costs and handlers (ceilings, refunds, parallel requests, tickets, the sample exception, fail closed); the Durable Object class in the real Workers runtime (`wrangler dev`) with 40 parallel requests against a ceiling, tickets, bad input and a restart that kept the numbers; the whole built app under `wrangler dev` with refunds and a parallel ceiling; and the built app in a real browser against a fake AI service, five questions then locked, a hand-made request with no ticket refused, and a third analysis refused once real usage reached a $0.02 day. Not yet tried on the live site: the deploy that creates the Durable Object.
- Limits of the design: the estimate is not the bill (Groq's console is). One Durable Object handles every request, which is far more than this site needs but is a single point to remember if it ever grows a lot. Someone with many addresses who passes the human check each time can still use up the day's budget, which is what the daily ceiling is for. There is no page that shows the day's spend yet.
- Status: built on the `launch-limits` branch with D29, not yet merged.

## D31. Privacy section and closing banner follow the owner's reference screenshot

- Privacy ("How your document is handled"): the desk colour instead of the off-white panel, no introduction line, a rule under the heading, and the four points as plain columns (no box, border or background) with the title at 16px and 500 and the text at 14px. The note and the two links sit under the columns as before. "word for word" in the fourth point has a solid yellow highlighter box (`.marker-fill`, a new small class). The shared `.marker-band` (a strip under the lower half of the letters) stays for the wordmark and the headline, because a strip suits large type and a box suits a phrase in small text. Only the layout of the screenshot was followed. The wording is the current wording ("Your text is not saved", and the zero data retention note), not the older text visible in the screenshot, so the page does not claim "no database" (see D30).
- Closing banner ("Less waffle, more clarity"): it runs the full width of the page as a dark band, with no rounded block inside a paper band. Its content sits in the same 72rem container as every other section. The paragraph can run to 40rem, and the button is 52px tall with 18px text, as in the screenshot. That is a judgement call: D28 kept buttons at 40px, and this one is larger because the screenshot shows it larger. Putting it back is a two-line change in `.premium .btn--primary`.
- Checked in a real browser at 375, 768, 1280 and 1536px: the banner spans the full viewport at every width with no sideways scroll, the four points sit in one row from 1280px and stack on a phone, and contrast is 6.6 or more for text on the desk colour, 5.1 for links, 12.3 for text on the highlight and 12.8 for text on the banner. Tests in `src/design-system.test.ts` keep the highlight, the plain columns and the full-width banner from drifting.
- Status: built on the `home-privacy-banner` branch, not yet merged.

## D32. Blank space below the footer on the redaction review

- Bug (reported by the owner): on `/tools/redact`, after opening the example, the page could be scrolled past the footer into a tall empty area. On the live site the page measured 1960px while the footer ended at 1093px.
- Cause: the review has two panes that scroll on their own. The "add a detail" row at the bottom of the left pane holds two visually hidden labels (`.sr-only`, which is `position: absolute`). Nothing around them was positioned, so they were not held inside the pane. They kept their place in the pane's long content, about 1960px down the page, but the pane's scrolling did not clip them, so they stretched the scrollable area of the whole page. Only the redaction review has such labels at the bottom of a pane, which is why the contract tool did not show it.
- Fix: `.pane` is now `position: relative`, so anything absolutely positioned inside a pane stays inside it. One line of CSS. The pane still scrolls to its last item.
- Checked in a real browser at 375 and 1280px on 12 pages and 8 tool states (the redaction example with each preview and "Select none", and the contract sample with each tab): in every one the page ends exactly at the bottom of the footer. A test in `src/design-system.test.ts` keeps `.pane` positioned.
- Status: built on the `fix-redact-footer` branch, not yet merged.

## D33. No footer on the tool pages

- Decision (owner): the tool pages (`/tools/redact` and `/tools/explain-contract`, and anything later under `/tools/`) have no footer. They are full-screen workspaces, and a footer under a two-pane workspace only added a second thing to scroll past. Every other page keeps its footer.
- How: the footer stays in the root layout, wrapped in a small client component, `FooterGate`, that leaves it out for any path that starts with `/tools` (`showsFooter` in `src/lib/site.ts`, with a test). The page HTML leaves the footer out too, so there is no flash, and moving between a tool and another page by a link adds or removes it without a reload. A route group would have meant moving every other page.
- Effect: on a desktop screen the tool pages no longer scroll as a page (the panes scroll inside). The footer links (Terms, Privacy, Disclaimer, About, Contact) are no longer one click away from a tool page. The header still has Tools, Pricing and Business, and the privacy and trust page is linked from the home page. If the legal links are wanted back on the tools, a one-line "Terms, Privacy, Disclaimer" note in the tool bar would do it.
- Checked in a real browser at 375 and 1280px: no footer on either tool page, including the redaction review and the contract sample; a footer on the home, pricing, about, terms and privacy-and-trust pages; and following links between them adds and removes it correctly. The contract tool's first screen is 2px taller than an 800px window, which is its content height and is left alone.
- Status: built on the `remove-tools-footer` branch.

## D34. A demo video on the home page

- Decision (owner): one block under the headline and above the tool grid shows a short recording of the real "Explain a contract" tool. The rest of the home page is unchanged.
- What it shows: the sample contract only (the saved result and a saved answer, from `/api/sample`), so no model is called and no real or personal document appears. It runs about 20 seconds: the sample loads, the key terms, the risk list scrolled and one risk opened so the document jumps to the highlighted clause on page 3, then one saved question with its cited answer.
- Why video and not a GIF: the 20 second run is 1.7 MB as MP4 or WebM at 1280 wide, sharp and pausable. The same run as a GIF is 4.3 MB at only 800 wide with 48 colours, softer and impossible to pause. The GIF (`public/demo/explain-contract.gif`) is for LinkedIn and the README only. A test fails if any page or component refers to it.
- How to re-record it whenever the screens change: `npm run build`, then `npm run demo:record`. `scripts/record-demo.ts` starts the production build on a spare port, plays the run in Chromium at 1280x800 in the light theme with a gliding pointer, and writes `explain-contract.mp4`, `.webm`, `-poster.jpg` and `.gif` into `public/demo/` with ffmpeg. It needs ffmpeg and Playwright's Chromium. It stops and writes nothing if there is a console error, a failed or error response, a step that takes more than 2 seconds (the sample must be ready in 3), a request to a live analysis route, sideways scrolling, a run outside 14 to 21 seconds, or a file over its size aim (MP4 and WebM 2 MB, GIF 5 MB). Settings: `DEMO_URL`, `DEMO_PORT`, `KEEP_RAW=1`, `DEMO_DEBUG=<png path>` for a picture of the screen when a step fails. If the sample or the risk it clicks changes, update `RISK_TITLE` and `SAMPLE_QUESTION` in the script, and the page number in `DEMO_LABEL` in `HomeDemo.tsx`.
- When it loads (measured with Lighthouse, 3 runs each, locally on a production build):
  - Before the change: mobile 91, desktop 100, the headline is the largest paint (3.3 s mobile, 0.69 s desktop).
  - First attempt, load once the page had been idle for 1.5 seconds: mobile 82, desktop 99. The video's first frame became the largest paint (4.4 s) and the page grew from 0.4 MB to 2.3 MB. Waiting a moment does not help, because the lab run waits for a moment too.
  - Final rule: nothing is requested until the visitor first scrolls, taps, types or presses play on the placeholder (the same inputs the browser uses to stop timing the largest paint), and the frame is on screen or within 200px. Until then the frame is a plain drawing of the two panes made with a CSS gradient (a gradient is not an image, so it can never be the largest paint) with a play button. Result: mobile 90, desktop 100, the headline is the largest paint again (3.3 s, 0.69 s), 0.4 MB. The mobile score moves between 89 and 92 from run to run on the blocking time, before and after.
  - What a visitor sees: someone who scrolls or taps gets the video playing at once. Someone who only reads the headline sees the placeholder and a play button until they do something. That is the price of not touching the largest paint.
- Other details: the frame is 960px at most, with a 1px `--line` border, a 12px radius, the card shadow and only existing tokens. The caption is `--text-sm`. The screen has a fixed 8:5 shape, so nothing shifts when the video arrives. The video is muted, loops, plays inline, preloads metadata, has the poster and the WebM then MP4 sources, an `aria-label` describing it, and a pause button (a looping video needs one). With reduced motion it does not autoplay: it shows the poster with a large play button, and plays when pressed. Without JavaScript a `<noscript>` player with controls is offered. The CSP gets an explicit `media-src 'self'` (it was covered by `default-src` already) and `public/_headers` keeps `/demo/*` for an hour, because those files keep their names when re-recorded.
- Preview link: Cloudflare does not generate Version URLs (preview aliases) for a Worker that implements a Durable Object, and the live Worker does (the spending ledger, D30), so the planned `wrangler versions upload --preview-alias` cannot work. Instead a branch is put on a separate Worker, `unwafffle-preview`, set up in `wrangler.preview.jsonc`: its own name and a workers.dev address only (no routes, so unwafffle.com and its DNS are untouched), its own empty ledger and its own rate limit counters (ids 2001 to 2003, not the live 1001 to 1003), the AI off (`LIVE_ANALYSIS` off), both spending ceilings at zero, payments off, and no secrets (no AI key, no human check key). Only the saved sample works, which is all the demo needs. A test keeps those properties.
- How the preview is deployed: by `.github/workflows/preview-cloudflare.yml`, on every push to a branch other than main, using the same two repository secrets as the main deploy, and printing the address in the job summary. One preview exists at a time (the newest push replaces it). It was not done from the coding session, because the session's credential is injected by a proxy that also overwrites the separate token Wrangler uses to upload static files, so the upload fails there. The workflow for main is unchanged. Remove the preview with `npx wrangler delete --config wrangler.preview.jsonc` (needs the Cloudflare token) or delete the Worker `unwafffle-preview` in the dashboard.
- Things to know about the preview: it is a public address that search engines could find (it has no noindex), so delete it when it is no longer needed. The Turnstile widget does not appear, because the human check is not configured on the preview and the AI is off. The preview does not share the live ledger, rate limits or secrets, so it cannot spend money or touch live data.
- Status: merged into main and deployed.

## D35. License: all rights reserved

- Decision (owner): the repository's license is "Copyright © 2026 DarVista Tech Consultancy FZ-LLC. All rights reserved." It replaces the MIT license, which named the owner personally and let anyone copy, host and sell the code. The product belongs to the company, and the code (prompts, quote checking, redaction, design) is what the product is made of.
- Effect: nobody may use, copy, modify, host or sell the code without written permission, and being able to see it does not change that. The notice also says the software is provided as is and is not legal advice. It is plain wording, not reviewed by a lawyer, so have it reviewed with the terms and privacy pages.
- Limits: this does not take back the MIT license for anyone who copied the repository while it was MIT. Visibility is a separate choice. The repository can stay public (the test results and code can still be read) or be made private. The home page and the privacy page link to the test results on GitHub, which would stop working if the repository went private.
- The safety checklist (`scripts/prepublic-check.ts`) now checks for this notice instead of MIT, and README's License section matches.
- Status: merged into main and deployed.

## D36. Straight to the tool, live tools first, and results that scan

- Decision (owner): four changes to the home page and the contract results. They replace the parts of D19 about "Get started" and the category filter.
- Buttons: "Get started" in the header and the new "Explain a contract free" under the headline both open the Explain a contract tool. The address comes from `src/lib/tools/registry.ts` through `src/lib/site.ts`. Pricing stays in the navigation and in the closing banner.
- Tools: the live tools are large cards and the others are a plain "Coming next" list with no links. The filter is gone, because it sorted six tools of which two worked. The split is the registry's `status`, so changing a tool to `live` moves it up.
- Results summary: one line of counts in the existing summary, each a button to its section. The counting is in `src/lib/ui/summary.ts` and reads only the verified lists the page shows, so a point dropped by quote checking is never counted.
  - "Clauses to check" counts clauses, not flags, so two flags on one clause count once. The Risks tab still shows the number of flags.
  - "Deadlines" are end dates and notice periods. "Payment terms" are amounts, schedules and deposits. Renewals, start dates and late fees stay under "Other key terms". The key terms tab is now split into the same sections, so each count has a place to go.
- Risk levels: a filled pill with the level in words, and a left border in the same colour. Low risk moved from blue to the brand teal. The level is always written out, so colour is never the only signal.
- Contrast: no text failed WCAG AA. The grey used for quotes and labels was already above 4.5 to 1 on every background, so it is unchanged. A test now holds the text colours and the three levels to it.
- The home page demo was re-recorded with `npm run demo:record` (D34), so it shows the new results view.
- Status: merged into main and deployed.

## D37. Design polish before publishing

- Decision (owner): 17 polish rules applied across the site, without changing the design direction. `src/polish.test.ts` holds the ones that can be checked from the source.
- One edge: every page starts on the same left line as the header, through `--gutter` and `--edge` in `globals.css`. Text pages, pricing and checkout were centred columns and are now left aligned. The home page demo is as wide as the page container (it was 960px, D34). In the two-panel workspace the header and tool bar move out to the window's edges with the panels. Home page columns and the footer share their middle line.
- Sharing: `pageMetadata` in `src/lib/metadata.ts` gives each page its own title, description, address and picture. Before, every shared link showed the home page's title. The picture is `public/social-card.png`, redrawn in the brand fonts by `scripts/make-social-image.ts` (the old one had fallen back to a system serif).
- Rows and quotes: the active row's highlight fills the gutter beside the text, so the words stay on the heading's line. Quotes lose their side rule and get quote marks, with the opening one hung outside the text.
- Shadows carry the desk's warm hue. All colours outside `:root` are tokens.
- Codes: redaction labels use the system code font with a slashed zero, because Inter as Google serves it has none.
- Buttons never wrap. The sample's two long saved questions have shorter button text (`questionLabel`), and the full question still heads the answer.
- Full-height layouts use `svh`. The two underlines in the redaction preview are explained in words.
- Not needed: there is no fading gradient on the site to ease (the marker band and the demo placeholder are hard-edged on purpose), and no overlapping parts that fade one by one.
- Known exception: the README and LinkedIn GIF runs at about 8 frames a second to stay under 5 MB. The site uses the 25 frames a second video.
- Status: built on the `ux-fixes` branch, not yet merged.

## Future enhancements
- Make the analysis calls more reliable when the model returns JSON the server rejects: more retries, a different retry strategy, or a shorter output. It failed twice in a row on one contract in the last eval run.
- Scanned PDFs through OCR.
- A labelled local mode (for example Ollama) for real documents, and better redaction.
- Allow a quote written with "..." by verifying each piece separately, in order, in the
  same clause, and highlighting each piece. Every piece would still be exact text.
- Cross-check numbers in a key term's `value` against its quote, to catch loose summaries.
- Fuzzy matching as a tight fallback (must also match every number and date).
- Retrieval over clauses for documents beyond the free-tier size limit.
- Group several flags on one clause in the UI.
- Subtle risks the models missed on the sample (an "independent contractor" clause
  where the client still controls hours and equipment).
- Re-check model names and free-tier limits regularly: they change often.
- A true redacted PDF export, where the text is removed from the file and not covered by boxes (see D18).
- Accounts and payments, with a tiny store holding only an email, a credit balance and payment IDs, never document text.
- Questions to ask before signing, and suggested wording. These need careful framing as information, not advice.
- Compare two versions, revision suggestions, negotiation scripts (all listed as coming soon). Key dates export, explain one clause and plain summary were dropped from the coming-soon list by the owner.
- Revision suggestions and negotiation scripts need careful framing as information, not advice, before they are built.
