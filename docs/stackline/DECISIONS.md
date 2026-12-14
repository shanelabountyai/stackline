# stackline: decisions

This file outranks the PRD and the plans where they differ. Rows are never edited or renumbered; a change is a new
row that names the row it replaces.

Rows D-001 onward were made by Claude on 2026-12-08 in a scheduled run with nobody watching, started from Shane's go in
chat on 2026-12-07 (about 7:35 PM CT). The run prompt said not to ask questions: each row is the most reasonable
reading, and a row marked **default awaiting Shane** stays in force until he says otherwise. "Run prompt" means the
stored prompt of that scheduled task.

## Set-up and run decisions

| ID | Decision | Why | Option not taken |
|---|---|---|---|
| D-001 | **`main` was created with one empty commit, `e272b1b` "Initial commit", and pushed.** At the start gate `gh api repos/shanelabountyai/stackline` returned a public repo (`size` 0) and `/commits` returned HTTP 409 "Git Repository is empty"; `git ls-remote` listed no refs. That is the only push to `main` in this run. | Run prompt's start gate, for exactly this state. | Stopping; pushing the template tree to `main`. |
| D-002 | **Stack: a clone of saas-foundation v1.7.0** (Next.js 16, Prisma 7, PostgreSQL 17, vitest, Playwright, Node 22). | Run prompt. | |
| D-003 | **Port 9400, recorded but not verified against the owner's port table.** The cloud session cannot read `~/.claude/CLAUDE.md`. The run prompt lists the ports taken and names 9400; `CLONES.md` at v1.7.0 mentions no 9400. `new-project` checks the table only if the file exists, and here it does not. | Run prompt. | Stopping to confirm: the owner said not to ask. |
| D-004 | **The v1.7.0 tree is copied; stackline shares no git history with the template.** The tree came from `git archive v1.7.0` of a read-only clone of the public `shanelabountyai/saas-foundation`. The tag points at `4938406` ("Merge pull request #27 from shanelabountyai/security/v1.7.0"); the copy commit `5d7743b` has tree `37c941c`, **identical to the tag's tree**, 314 files. Nothing was pushed to the template. | Run prompt ("clones copy the template tree with no shared git history"). | Rebuilding `main` on the template's history. |
| D-005 | **Phase 0 uses the tag v1.7.0, not saas-foundation `main`.** `main` was `c7a9e3b` at this run's `git ls-remote` (the run prompt recorded `b3805a8` at an earlier preflight, so it has moved). | `FOUNDATION_VERSION` names the release a clone started from, and `foundation:drift` compares against it. | Copying `main`. |
| D-006 | **`billing` is removed by the template's own recipe** (`removeModule('.', 'billing')` from `scripts/foundation-modules.ts`): 8 files deleted and the marked lines removed from 5 (13 files, 607 lines). The recipe deletes `tests/invariants/inv-12-webhooks.test.ts` and `e2e/billing.spec.ts`, which test the removed module, and one marked line of the template-owned `src/core/db/cross-org.ts`; drift accepts exactly this. No other test was touched. The billing tables stay in the migration history, and the `STRIPE_*` names stay in `.env.example` because INV-14 ties that file to the template-owned `env.ts`. | stackline sells nothing. The run prompt names billing as expected. | Keeping it; a clone migration to drop its tables now. |
| D-007 | **`notifications`, `sso` and `apikeys` stay, unwired. Default awaiting Shane (PRD Decision 10).** | Each removal is a further difference from the template for no present gain; CI's `modules-removed` job already proves the tree builds without them. | Removing `notifications` too, making "nothing is sent" structural. |
| D-008 | **This repository's copy of `CLONES.md` is left as the template wrote it.** The template's checklist asks for a row in the template's own `CLONES.md`, which this run must not write (read-only, never push). The row text is a "You" step in `NEXT.md`. | The copy is a snapshot of the template's registry. | Adding the row to the copy. |
| D-009 | **Merge if green, by Shane's nightly merge loop, never by the run that wrote the pull request.** stackline is not deployed, so a pull request may be merged when all hold: no unfixed must-fix item from an independent review; every check run on the head commit succeeded; GitHub reports it mergeable; the head is the commit that was pushed; a merge commit, never squash or rebase. A pull request that touches Prisma migrations waits for Shane. The conditions are copied from intake-sla's D-009. | Run prompt ("Never merge (Shane's nightly merge loop handles merge-if-green)"). | "Never merge", as the deployed repos have. |
| D-010 | **Draft PR #1 was opened right after the Phase 0 commits, before the documents**, so CI could run on the clone while the PRD was written. Commit order on `kickoff` is therefore Phase 0, then PRD and kit, then the Phase 1 plan. | CI is the only place the full gate can run (D-011). | Pushing once at the end. |
| D-011 | **`npm ci` exits 1 in the cloud session: its `postinstall` (`prisma generate`) is refused** (`binaries.prisma.sh`, HTTP 403 from the agent proxy). `node_modules/` is installed. No workaround was tried: no checksum-ignore variable, no stub engine, no other mirror, no `.env` file. Typecheck, most template tests and the build then fail only for the missing generated client; `foundation:check-modules` fails earlier because the session has no `rsync`. CI is the gate; the printed results are in `NEXT.md`. | Run prompt: record each step and error, let CI be the gate. | The `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING` route the error message suggests. |
| D-012 | **Local `foundation:drift` ran against the real tag**, fetched into the local clone with `git fetch https://github.com/shanelabountyai/saas-foundation refs/tags/v1.7.0:refs/tags/v1.7.0`. The tag was not pushed (only branches are pushed). | `foundation:drift` diffs against the ref named in `FOUNDATION_VERSION`. | A local stand-in tag on the copy commit (intake-sla's D-012, which had no template access). |
| D-013 | **Kit layout.** `CLAUDE.md`, `NEXT.md`, `README.md` at the root; the rest under `docs/stackline/`. Code homes: `src/lib/stack/` (pure engines), `config/stack/` (illustrative rule data), `fixtures/`, `tests/stack/`, `tools/` (Python stdlib oracle), `scripts/stack/`; from Phase 2 `prisma/schema/stack.prisma` and `src/app/o/[org]/stack/`. Shape follows intake-sla's `CLAUDE.md`, `NEXT.md`, `DECISIONS.md`, `IMPLEMENTATION_PLAN.md`, `PHASE-1-PLAN.md` and uptake's PRD and decisions, read from read-only clones. | Where the sibling repositories keep the same things. | |
| D-014 | **No model-fit check was waited on.** Shane's standing preference asks for one before a multi-step build, with a wait for his pick; this run was unattended and told not to ask, so it ran on the session's configured model (`claude-opus-5-5`). Recommendation for the next sessions: Phase 2 (schema, RLS, append-only trigger, role checks) on Opus, or Fable if the migration and RLS work is to be merged unattended; Phase 3 UI on Opus; mechanical fixture or copy passes on Sonnet. | The run prompt's "do not ask" is the more specific instruction. | Stopping to ask. |
| D-015 | **Date-only arithmetic.** `now` is a civil date (`YYYY-MM-DD`) passed into every engine; renewal and notice rules count whole days and business days. No time of day and no time zone: Phase 2 turns the clock's instant into the org's civil date at the edge. | Contracts state dates, not times; the run prompt's "date math pure with `now` as an argument". | Instants with a time zone. |
| D-016 | **All vendor, product, person and company names are invented for this repository and were not searched against any trademark or company register** (no network search was run). If one turns out to be real, it is replaced. | Run prompt: invent names; never use a real vendor's name. | Searching from an unattended run. |
| D-017 | **Phase 1 was built in this run**, on branch `phase-1` cut from `kickoff`, with draft PR #2 against `kickoff` (stacked). | Run prompt, scope item 4. | Stopping at the plan, as intake-sla's kickoff did. |
| D-018 | **The assist uses the template's existing `AI_ENABLED` flag; no `STACK_ASSIST` variable.** INV-14 requires `.env.example` to name exactly the keys of the template-owned `src/core/env.ts`, so a new name would mean editing a template-owned file. | Keeps drift clean with no patch. | A `FOUNDATION_PATCHES.md` entry for a new key. |
| D-019 | **PRD review.** The worked examples were derived by hand, cross-checked by a throwaway Python script (not committed), then recomputed by a fresh agent that saw only the PRD: about 229 expected values, all matched, 0 mismatched. It raised 1 must-fix (the taxonomy uniqueness rule, read literally, rejected the `webinars` entry whose name equals its id) and 15 should-fix points. Applied: the uniqueness rule now allows a capability's own id, name and aliases to coincide; a null actor never matches a null owner; all import fields are trimmed; import errors follow the table's order; seats are checked only when `licence_model` parsed as `per_seat`; the duplicate key is the (vendor, product) pair within the file; an over-long vendor or product is `BAD_VALUE`; absent optional columns read as blank; warnings on error rows count; keyword rules list plurals explicitly; the brief's findings are joined by `; ` (AI-04's text changed accordingly) and the owner line names an inactive owner; scenario errors are one per entry with duplicates last, and an empty list is valid; CAL-01 states no decisions; overlap is sorted by capability id only; distinct shelfware config key names; retired tools are left out of renewal and shelfware output. Left for Phase 2: matching an import against tools already stored, and the commit's tool-id slug. | A second reading before anything is frozen. | Leaving the wording for Phase 1 to discover. |

## Product defaults from the PRD's "Decisions for Shane"

Each is a **default awaiting Shane**. The number in brackets is the PRD's decision number.

| ID | Default in force | Options offered |
|---|---|---|
| D-020 | **[1] Roles: admin = ops lead, member = tool owner and finance partner, owner = CMO; a tool owner decides on their own tools.** | (b) finance partner as `scorekeeper`; (c) tool owners also edit seat counts. |
| D-021 | **[2] A calendar-basis deadline on a weekend or holiday moves earlier to the previous business day.** | (b) keep the calendar date. |
| D-022 | **[3] Risk window 20 business days, inclusive.** | (b) another number. |
| D-023 | **[4] Shelfware: minSeats 5, unassigned ≥ 2000 bps, inactive ≥ 3000 bps, inclusive; idle cost at the average seat price.** | (b) other values. |
| D-024 | **[5] Several capabilities per tool; overlap per capability; an exempt flag in the taxonomy.** | (b) one primary capability per tool. |
| D-025 | **[6] Scenario money: annual run-rate split into avoidable and locked-in by notice deadline; no proration.** | (b) prorate to the renewal date. |
| D-026 | **[7] Import is all or nothing: any row error blocks the commit.** | (b) commit the valid rows. |
| D-027 | **[8] Import dates: `YYYY-MM-DD` and US `M/D/YYYY`.** | (b) also day-first, chosen per file. |
| D-028 | **[9] A decision is bound to one renewal date; the latest wins; earlier ones are kept with `supersedes`.** | (b) one decision per tool, overwritten. |
| D-029 | **[10] Modules: see D-007.** | (b) also remove `notifications`. |
| D-030 | **[11] `autoRenew: false` follows the same renewal rule in v1.** | (b) a separate `expiring` status. |
| D-031 | **[12] One org-wide holiday list, as data.** | (b) weekends only. |
| D-032 | **[13] The illustrative values and invented names stand as written.** | (b) Shane's own values, each changed example re-derived by hand first. |

## Phase 1 plan defaults

| ID | Default in force | Options offered |
|---|---|---|
| D-033 | **Oracle in Python stdlib (`tools/oracle.py`).** | (b) TypeScript only. |
| D-034 | **Golden fixtures as JSON under `fixtures/golden/` with a SHA-256 manifest.** | (b) a fenced block in the PRD. |
| D-035 | **1,000 generated oracle cases, seed 20261208.** | (b) another number. |
| D-036 | **Phase 1 checks as extra steps in the existing `ci` job.** | (b) a separate job. |
