# Deploying Unwafffle to Cloudflare

This app runs on Cloudflare Workers through the OpenNext adapter, at https://unwafffle.com. I tested it in the
real Workers runtime on my machine (`wrangler dev`) before the first deploy, and then checked the live site in a
real browser: the pages, the security headers, reading a PDF in the browser, the sample, the human check and the rate limiter.

Two things to know first:

- **Cache Components are switched off** in `next.config.ts`. With them on, every page returned a 500 on
  Workers. The app does not use anything they add. See DECISIONS.md, D21.
- **Use a paid Workers plan.** The built Worker is about 1.6 MB compressed, which fits the free plan's
  3 MB size limit. But as I understand it the free plan gives only about 10 ms of processor time per
  request, which is too little for page rendering. Check Cloudflare's current limits page before relying
  on this. Waiting for the AI model does not count as processor time.

The same code still builds and runs with `next build` and `next start`, so Vercel or a plain Node server
keep working.

## One-time setup

1. Install and log in. You do the login yourself.

```bash
npm install
npx wrangler login
```

2. Set the secrets. Each command asks for the value. Never put a secret in `wrangler.jsonc`.

```bash
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

3. Create the human check in the Cloudflare dashboard (Turnstile, add widget). Use the domain
   `unwafffle.com`. Put the site key in `wrangler.jsonc` under `vars` as `TURNSTILE_SITE_KEY`. The secret
   key is the one you just stored. Both must be set. If only the secret is set, the page tells people
   analysis is paused, on purpose, rather than leaving the check off.

4. Set the build-time values. The browser checks a few things too, so these are fixed when the site is
   built. Put them in the build environment (Workers Builds settings, or a local `.env.production`):

```bash
NEXT_PUBLIC_SITE_URL=https://unwafffle.com
# The size limits the browser checks. The deploy workflow sets NEXT_PUBLIC_MAX_PAGES to 30 for you.
# Change it there, and MAX_PAGES in wrangler.jsonc, together:
# NEXT_PUBLIC_MAX_PAGES=30
# NEXT_PUBLIC_MAX_UPLOAD_MB=4
# NEXT_PUBLIC_MAX_QUESTIONS=5
```

## Deploying automatically (GitHub Actions)

`.github/workflows/deploy-cloudflare.yml` deploys the site every time `main` changes, and you can also run it
by hand from the Actions tab. It type-checks, lints, runs the tests and the safety checklist first, and only
deploys if they all pass. It runs on GitHub's servers, which upload straight to Cloudflare.

Set it up once, in GitHub, under Settings, Secrets and variables, Actions, New repository secret:

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token limited to your account and the `unwafffle.com` zone, with
  Workers Scripts: Edit, Account Settings: Read, Workers Routes: Edit, DNS: Edit, Zone: Read, Zone WAF: Edit,
  Zone Settings: Edit and Turnstile: Edit.
- `CLOUDFLARE_ACCOUNT_ID`: your Cloudflare account id.

A deploy never touches the Worker's own secrets (`GROQ_API_KEY`, `TURNSTILE_SECRET_KEY`). It does reset the
plain settings in `wrangler.jsonc` (such as `LIVE_ANALYSIS`) to what the file says, so change them in the file.

## Build, try it locally, deploy by hand

```bash
npm run cf:build      # builds the Worker into .open-next/
npm run cf:preview    # runs it locally in the Workers runtime (copy .dev.vars.example to .dev.vars first)
npm run cf:deploy     # uploads it to your Cloudflare account
```

## Your domain

The domain is already on Cloudflare. In the dashboard open the Worker, then Settings, Domains and routes,
and add a custom domain `unwafffle.com`. Cloudflare creates the DNS record for you.

In SSL/TLS, turn on Always Use HTTPS. The app already sends a `Strict-Transport-Security` header with a
one-year lifetime. Adding subdomains or preload is your decision, because it is hard to undo.

## Limits against abuse

Two layers, and the first is yours to set up:

1. **A rule in front of the Worker (recommended).** In Security, WAF, Rate limiting rules, add a rule for
   the paths `/api/analyze-text` and `/api/ask` that limits each IP address. On the free plan the window
   can only be 10 seconds, so use something like 20 requests in 10 seconds with a 10 second block. This stops
   a flood before it reaches the Worker at all. The free plan allows one such rule, so use one rule with an
   "or" on the two paths. The per-minute limits in the Worker do the finer work.
2. **In the Worker.** `wrangler.jsonc` has three rate limiters (analysis 3 a minute, questions 15, checkout
   10, per address). They are shared by every copy of the Worker. To change a number, change `limit` there
   and keep `DEFAULT_PER_MINUTE` in `src/lib/abuse/rate-limit.ts` in step.

The kill switch is `LIVE_ANALYSIS=off`. For the contract tool page it is read on every visit, so changing
the variable in the dashboard takes effect straight away with no new deploy.

## Size limits and what they cost

The launch settings in `wrangler.jsonc` are `MAX_PAGES=30` and `MAX_DOCUMENT_TOKENS=36000`. The token limit is the one that
controls cost, because every analysis sends the whole document to the model twice. As a rough guide, a 30 page contract
costs about 1 to 1.5 cents to analyse and a question about it about 0.4 cents, at Groq's list prices. Measure a real
30 page document on the live site and check the Groq console before sharing widely.

A document may be asked 5 follow-up questions (`MAX_QUESTIONS`). The server counts them, using the spending ledger below.

## The spending ledger

One Durable Object, `LedgerObject` (`src/lib/spend`), keeps a few numbers shared by every copy of the Worker:

- How much AI use has been spent today and this month. Each analysis and each question holds back an estimate before
  it runs, is corrected to the real cost from the token counts afterwards, and gives the money back if the AI service
  fails. When today's or this month's ceiling would be passed, people get a friendly "budget used up" message and the
  sample still works. The ceilings are `DAILY_SPEND_LIMIT_USD` (1.50) and `MONTHLY_SPEND_LIMIT_USD` (4.00) in
  `wrangler.jsonc`. Keep the monthly one under the cap you set in Groq's console, because ours is an estimate (token
  counts plus a 15% margin, at the list prices in `src/lib/spend/cost.ts`) and theirs is the real bill.
- For each analysed document, a random ticket with how many questions are left and how long the document was. A question
  needs its ticket, so questions cannot be asked without analysing a document first (which needs the human check), and
  the count cannot be got round by sending requests by hand. Tickets are deleted after 12 hours.

It holds no text, no addresses and nothing that names a person. If the ledger cannot be reached, analysis and questions
pause rather than run unwatched. The saved sample can be asked about without a ticket, because it is public and costs
about a third of a cent a question, but it still counts against the ceilings.

`wrangler.jsonc` points `main` at `cloudflare/worker.mjs`, which re-exports the OpenNext Worker and adds the
`LedgerObject` class. The first deploy runs the migration that creates it. The safety checklist fails if the binding,
the migration or the ceilings are removed. Locally, `next dev` and tests count in memory; `npm run cf:preview` uses a
real Durable Object.

To see where the day stands, there is no page for it yet. If the budget runs out, the message appears on the site, and
Groq's console shows the real spend.

## Settings that need a new build

`PAYMENTS_ENABLED` is read when the pages are built (the header needs it), so changing it needs a new
build. `LIVE_ANALYSIS` for the routes and the contract tool page, the size limits (`MAX_DOCUMENT_TOKENS`,
`MAX_PAGES`) and the rate limits are read at request time. The browser copies of the limits (`NEXT_PUBLIC_MAX_PAGES`,
`NEXT_PUBLIC_MAX_UPLOAD_MB`, `NEXT_PUBLIC_MAX_QUESTIONS`) need a new build.

## Logs

`observability` is off in `wrangler.jsonc`, so Workers Logs keep nothing about requests. The app logs only
error names, never a request body, document text or a question, and a checklist script enforces that
(`npx tsx scripts/prepublic-check.ts`). If you ever turn logs on to debug, turn them off again afterwards,
and do not add a log drain that records request bodies.

## If something goes wrong

- A page shows a 500: run `npm run cf:preview` and reproduce it locally. Check you did not turn Cache
  Components back on.
- Analysis says "The AI model could not be reached": check `GROQ_API_KEY` is set as a secret, and the
  Groq spending cap and plan.
- The check never appears: the site key and the secret must come from the same Turnstile widget, and the
  widget must list your domain.
- Roll back from the dashboard (Deployments) or redeploy an earlier commit.
