# stackline: implementation plan

Implements `PRD.md`. `DECISIONS.md` outranks both. One phase per session; each stops at its gate, writes the next
phase's plan, and waits for review. No phase starts while the previous phase's exit criteria fail. Branches are
stacked: each is cut from the previous phase's branch, and each phase has one draft pull request against it.

Sizes are in sessions and are a guess, not a measurement.

| Phase | Scope | Branch (base) | Guess |
|---|---|---|---|
| 0 | Clone setup | `kickoff` (`main`) | done in the kickoff run |
| 1 | Pure engines and fixtures | `phase-1` (`kickoff`) | built in the kickoff run (D-017) |
| 2 | Schema and persistence | `phase-2` (`phase-1`) | 1 to 2 |
| 3 | UI | `phase-3` (`phase-2`) | 2 |
| 4 | Demo seed, e2e and closeout | `phase-4` (`phase-3`) | 1 |

## Phase 0: clone setup

**Scope.** Copy the saas-foundation v1.7.0 tree (no shared history, D-004). `npm run new-project -- stackline 9400`.
Remove `billing` by the template's recipe (D-006). Keep CI as the template ships it. Kickoff kit and scope-honesty
block in place.

**Exit criteria.**

1. CI on the pull request is green: job `ci (off)` (lint, typecheck, migrate, vitest, Playwright against a production
   build) and job `modules-removed` (`foundation:check-modules`, which includes drift against the scratch base).
2. `npm run foundation:drift` prints clean against v1.7.0 with `billing` removed.
3. `git ls-files | grep -iE "\.env|secret|credential|\.pem$|\.key$"` lists only `.env.example` and template source
   files whose names contain those words.
4. No template-owned path differs from the tag except by the removal recipe.

## Phase 1: pure engines and fixtures

**Scope.** Everything under `src/lib/stack/`: civil dates and the business calendar, taxonomy and tool validation,
renewal deadlines and status, shelfware, overlap, orphans, the renewal calendar, the consolidation scenario, the
decision trail, the CSV parser and import preview, money parsing and formatting, the fake assist. Illustrative
configuration under `config/stack/`. Golden fixtures transcribed from the PRD's worked examples before any engine code.
A Python stdlib oracle for the business-day arithmetic and a seeded generator. No database, no route, no schema, no UI.

Detail: `PHASE-1-PLAN.md`.

**Exit criteria.**

1. `npm run stack:eval` reproduces every golden case exactly and prints the count (56).
2. `npm run stack:lint` is clean.
3. `npm run fixtures:check` is clean: each golden file's SHA-256 matches `fixtures/golden/MANIFEST.json`.
4. The oracle agrees with the engine on every generated case; the count and the seed are printed.
5. The shuffle test passes: configuration with its keys reordered gives byte-identical output.
6. The template's gate is unchanged and green in CI: lint, typecheck, test, build, drift, check-modules.
7. `docs/stackline/PHASE-2-PLAN.md` is written. Stop.

## Phase 2: schema and persistence

**Scope.** `prisma/schema/stack.prisma`: `Person`, `Tool`, `Contract`, `ToolCapability`, `Integration`, `Decision`
(append-only, trigger), `ImportBatch` (the committed file's hash and row count), and versioned configuration documents
(`StackConfigVersion`: taxonomy, calendar, renewal, shelfware, assist keywords). Back-relations in `core.prisma` on
lines ending `// app`. RLS policies, export hooks, harness rows. A store that reads facts and passes them with "now"
from `src/core/clock.ts` to the Phase 1 engines. Server actions built by `orgAction`: import preview and commit,
tool edit, decision. The role checks of PRD section 12. No UI beyond what the tests need.

**Exit criteria.**

1. Structure tests: no model has a status, deadline, days-left, finding or savings column; every org-owned table has
   `orgId`, an RLS policy, an export entry and a harness row.
2. `Decision` refuses UPDATE and DELETE (integration test expects the trigger's exception).
3. The reference inventory, stored and read back, gives the same output as `stack:eval` for OV, OR, CAL and CS.
4. The IM file through the import action gives the IM-10 preview and writes nothing; a corrected file commits.
5. A member who does not own a tool gets `NOT_ALLOWED`; a row from another org is `notFound()`, identical to a missing
   id.
6. The template's invariants pass with the new actions discovered by the harness.
7. CI green, including `prisma migrate deploy` on Postgres 17. `PHASE-3-PLAN.md` written. Stop. The pull request
   touches migrations, so Shane merges it.

## Phase 3: UI

**Scope.** Under `src/app/o/[org]/stack/`: dashboard (four finding lists with counts), inventory table and tool page
(contract, seats, findings, renewal status, decision trail, record-a-decision form for those allowed), import (upload,
preview with per-row errors, commit), renewal calendar by month, scenario builder (pick tools, see the six outputs),
configuration pages (read-only view; edit by uploading a validated document), and the assist behind its flag.

**Exit criteria.**

1. e2e: an admin imports the IM file, sees the preview, fixes and commits; a tool owner records a decision; the
   renewal status changes to `decided` under a fixed test clock.
2. e2e: the dashboard, calendar and a scenario show the engines' numbers for a fixed fixture org.
3. Every status is a word, not colour alone; pages fit 390 px wide with no sideways page scroll; an automated
   accessibility scan reports no violations on each stack page (described as a scan, not an audit).
4. The app works with the assist off; with it on, the page labels the suggestion or draft as from a fake model or a
   template.
5. `PHASE-4-PLAN.md` written. Stop.

## Phase 4: demo seed, e2e and closeout

**Scope.** A synthetic demo org (an invented company, invented people on `example.com`, the reference inventory plus
enough tools for every finding type) generated deterministically from a fixed "today". `docs/DEMO.md` click-through.
README rewritten around the product, the scope-honesty block unchanged. A closeout note of what was built, what was
verified and how, and what was not.

**Exit criteria.**

1. `npm run seed:stack` is idempotent and refuses a cloud database, as the template's seed does.
2. The demo script works end to end on the seeded data in e2e.
3. Every number in the README and the demo script was printed by a command in the repository, named beside it.
4. Full gate green in CI.

## Risks

| Risk | Mitigation |
|---|---|
| A hand-derived expected value is wrong | Shown arithmetic in the PRD; a throwaway cross-check; an agent that saw only the PRD recomputed every value (D-019); the Phase 1 oracle is a second implementation; a disagreement stops the run |
| The rules are consistent but not what a real team wants | The numbered Decisions for Shane; every threshold is data |
| Hand-rolled civil-date arithmetic is subtly wrong | Known-answer tests; the oracle uses Python's `datetime`, so the two share no date code |
| Import parsing accepts something it should refuse | Every IM case is golden; extra unit tests for quoting, blank lines, row shape and money edge cases |
| The cloud session cannot generate the Prisma client | Record it; CI is the gate; Phase 1 engine tests need no client |
| The template moves on | `foundation:status` at the start of each phase; upgrades are hand ports with no shared history |
