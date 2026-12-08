# CLAUDE.md — stackline

Martech Stack & Renewal Auditor: an inventory of a marketing-ops team's tools and contracts, with overlap, shelfware,
renewal-risk and orphan findings computed from rules held as data, a renewal calendar, a consolidation scenario, a
preview-first CSV import, and owner decisions (keep / renegotiate / cut) with a full audit trail. A learning and
portfolio project by Lab Intelligence, on a tree copy of saas-foundation v1.7.0. **Synthetic data only. Not deployed.
The AI assist runs on a fake model with a fixture response and a template fallback, permanently in this repository.**
Keep the scope-honesty block in `README.md` verbatim.

Read first, in order: `NEXT.md` (session state; the top section is the latest run), `docs/stackline/DECISIONS.md`
(authoritative; outranks the PRD), `docs/stackline/PRD.md` (what), `docs/stackline/IMPLEMENTATION_PLAN.md` (phases
and gates), the current phase plan (`docs/stackline/PHASE-1-PLAN.md`, then `PHASE-2-PLAN.md` once written).

## Honesty rules

1. **No invented numbers.** No statistics, benchmarks, savings rates, percentages or adoption figures unless a command
   in this repository printed them, and then with the command. A value chosen for an example is labelled
   illustrative. Everything in `config/stack/` is illustrative and says so. Scenario figures are arithmetic on invented
   data, never a forecast.
2. **No testimonials, logos, quotes, customers or users.** There are none.
3. **Synthetic data only.** Invented people, companies, vendors and products; addresses on `example.com`. Never a real
   vendor's name, logo or price, and never a real person, company or export, in the repository, a fixture or a test.
4. **Not deployed.** Never write "live", "launched", "in production", "customers" or "users" about stackline. Do not
   create hosting projects, accounts, domains, environment variables or secrets. `.env.example` holds names only.
5. **The fake stays a fake.** No provider SDK, no AI SDK, no API key, no live model call: not locally, not in CI, not
   in a test. Output from `FakeModel` is never presented as model output or as accuracy.
6. **Nothing is sent.** No live email, chat message, calendar invite or webhook.
7. **Say what a test shows.** "56 golden cases pass" is a fact; "correct" is not. The limits are in PRD section 15.
8. **Report what could not run.** If a command cannot run in this session, record the command and the error in
   `NEXT.md` and the pull request. Never write that something passed unless you saw it pass.
9. **No biography here.** Copy about Shane or Lab Intelligence beyond "built by Lab Intelligence" is his to write. Never
   name PMI; never use a "26 to 3" figure.

## Non-negotiables

1. **All date math is pure and takes `now` as an argument.** `src/lib/stack/` imports only itself and `zod`. No clock,
   randomness, network, environment, database, Next.js, `@/core`, `@/modules` or `@/app`. `stack:lint` enforces it.
2. **Money is integer cents; proportions are basis points.** Integer division with the remainder dropped, only in the
   one `idiv` helper. No float, `parseFloat` or `toFixed` in an engine. `Date` is not used under `src/lib/stack/`:
   a date is a `YYYY-MM-DD` string turned into an integer day number by civil-date arithmetic.
3. **Nothing derived is stored.** Findings, statuses, deadlines, days left, calendars and savings are computed on
   read. No model gains a status, deadline, days-left, finding or savings column (a structure test from Phase 2).
4. **Decisions are append-only.** No code path edits or deletes a decision; from Phase 2 a database trigger refuses it.
   The current decision is the latest accepted one for a tool and renewal date.
5. **Closed code sets in a stated precedence.** A new status, refusal or import code needs a `DECISIONS.md` row first.
6. **Rules are data.** No capability, threshold, window, horizon, holiday or keyword is hard-coded in an engine.
7. **Code decides; the assist only drafts.** Assist output never sets a capability, decision or status.
8. **Deterministic.** The same inputs and `now` give byte-identical canonical JSON. Iterate in a defined order.
9. **Golden values are frozen.** Expected values come from the PRD's worked examples, derived by hand. If an engine
   and a golden case disagree, stop and show Shane both derivations in `NEXT.md`. Never edit an expected value, and
   never delete, skip or weaken a test, invariant or gate, to get green.
10. **Template-owned paths are never edited** (`src/core/**`, `src/modules/**`, `prisma/schema/core.prisma` and the
    module schema files except back-relation lines ending `// app`, template migrations, `tests/invariants/**`,
    `scripts/foundation-*.ts`, the template's security routes: login, demo, onboarding, account, settings, share,
    health, cron, `src/proxy.ts`). `npm run foundation:drift` must pass. An unavoidable patch goes in
    `FOUNDATION_PATCHES.md` with a decisions row.

## Foundation rules (the template's, unchanged)

- stackline's own code lives in `src/lib/stack/` (pure engines), `config/stack/` (illustrative rule data),
  `fixtures/` (golden cases, generated cases, fake-model fixtures), `tests/stack/`, `tools/` (the Python stdlib
  oracle), `scripts/stack/`, and from Phase 2 `prisma/schema/stack.prisma` and `src/app/o/[org]/stack/`.
- Every page and route handler awaits `requireOrg` first. Every server action is built by `orgAction`, every row id in
  its schema is `ref('<model>')`, and a row from another org is `notFound()` before any other answer (INV-01 to 04).
- Every org-owned table has `orgId`, an RLS policy (`npm run rls:policies`), an entry in `src/app/export-hooks.ts` and
  a harness row in `tests/fixtures/app.ts`. A table with no `orgId` must be named in `GLOBAL_MODELS`.
- In route and store code "now" comes from `src/core/clock.ts` and is passed into the engines as a civil date.

## Working rules

- **Phase gate.** Do not start a phase until the previous phase's exit criteria pass. Phases: 0 clone setup, 1 pure
  engines and fixtures, 2 schema and persistence, 3 UI, 4 demo seed, e2e and closeout. Write the next phase's plan at
  the gate and stop for review.
- **Fixtures first, then the failing test, then the code.**
- **Branch and draft pull request, stacked: one branch per phase, cut from the previous one. Never force-push. Never
  commit to `main`.** Merge if green (D-009): stackline is not deployed; Shane's nightly merge loop may merge a pull
  request when every condition in D-009 holds. **The run that wrote a pull request never merges it.** A pull request
  that touches Prisma migrations is left for Shane.
- Small commits, one concern each, naming files explicitly (never `git add -A`, except the one template tree copy).
- **Ask before adding a dependency.** In an unattended run, do not add it: write the small thing yourself and record
  the choice. Specifically not without asking: a date library, a CSV parser, a money library, a rules engine, a
  validation library other than `zod`, any provider SDK, any AI SDK.
- **Judgment calls** go in `docs/stackline/DECISIONS.md` as the next `D-` row and in the pull request body. Never edit
  or renumber an existing row.
- **Decisions made in chat:** when Shane decides something outside this repo, the next session records it in
  `docs/stackline/DECISIONS.md` (who, when, the options) before building on it. A question already answered there is
  not asked again.
- **Cloud sessions** may not be able to download the Prisma engine or Playwright browsers, or start Postgres. Record
  exactly what could not run; CI decides. Do not work around it beyond what the template documents.
- End every session by updating `NEXT.md`: what was built, what was decided, what is open, the gate output as
  printed, and Shane's hand steps, each starting "You:".

## Cross-repo rules (Shane's, all build-log repos)

- Never call Notion, Stripe or Postman from unattended runs.
- Cloud builds of LLM features use a fake model and a template fallback, no API key.
- No invented numbers, metrics or testimonials. Briefs carry an "At a glance" block: who it is for, what was decided
  and what was left out, the complete journey, why someone comes back in week three, and design.
- Build-log repos are public by default. Whether stackline is on the nightly merge loop's scan list is unverified.

## Stack

TypeScript on a tree copy of saas-foundation v1.7.0 (Next.js 16, Prisma 7, PostgreSQL 17, vitest, Playwright). Port
**9400**. Node 22. `billing` removed; `notifications`, `sso` and `apikeys` kept and unwired (D-007). No shared git
history with the template (D-004): upgrades are hand ports, and the template tag is fetched locally for
`foundation:drift` (`git fetch https://github.com/shanelabountyai/saas-foundation refs/tags/v1.7.0:refs/tags/v1.7.0`;
never push that tag). Python only in `tools/` (stdlib only, run with `python3 -I`).

## Commands

From the template: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run foundation:drift`,
`npm run foundation:check-modules`, `npm run test:e2e`. Local setup on a laptop: `npm ci`, `npm run db:setup`,
`npm run seed:demo`, `npm run dev`, then `http://localhost:9400/demo`.

Phase 1:

- `npm run test:stack` — `vitest run tests/stack`: engine tests; need no database
- `npm run stack:lint` — fails on a forbidden import or token under `src/lib/stack/`
- `npm run stack:eval` — runs every golden case, one line per case plus totals, exits non-zero on any difference
- `npm run fixtures:check` — verifies the golden fixtures' checksums against `fixtures/golden/MANIFEST.json`
- `python3 -I tools/oracle.py --check` — the oracle's self-tests and a regeneration check of its committed answers

## Definition of done (any task)

Tests green, or recorded as "could not run here" with the command and error. `stack:eval` matches every golden case.
`stack:lint` and `fixtures:check` clean. `DECISIONS.md` updated if a rule changed. `NEXT.md` updated. Numbers, not
adjectives, in commit messages and the pull request.

## Morning pickup (after an overnight cloud run)

1. Read the run's PRs and the top section of `NEXT.md`: what was built, decided and left open, and the gate output.
2. **Clean, green, no open questions:** nothing to do; merge-if-green handles it (D-009). No need to pull it down.
3. **Needs judgment, checks failed, or it touches deploy or secrets:** pick it up locally. `git fetch`, check out the
   PR branch in VS Code, start Claude Code. It reads this file and `NEXT.md`, so it continues on the same branch and PR.
4. Make the decisions in that local session, not in chat, and record each one in `docs/stackline/DECISIONS.md` so the
   next run builds on it.
