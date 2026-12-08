# NEXT

## ▶ 2026-12-08, chat with Shane: all 21 decisions accepted

Shane went through each Decision for Shane with its options and a recommendation, and accepted every recommendation
(D-048). Phase 2 runs on Opus (D-049). No worked example, fixture or expected value changes. Phase 2 may start from
`docs/stackline/PHASE-2-PLAN.md`.

You: nothing more to decide before Phase 2.

## ▶ 2026-12-08 (scheduled run, nobody watching): stackline kicked off and Phase 1 built. Draft PRs #1 (`kickoff` → `main`) and #2 (`phase-1` → `kickoff`), neither merged. **Not deployed.**

Shane's go: chat 2026-12-07, about 7:35 PM CT. Reading taken: the stored run prompt, as written; no questions asked.
Judgment calls: D-001 to D-047 in `docs/stackline/DECISIONS.md`. **Next phase: 2 (schema and persistence), not
started**; its plan is `docs/stackline/PHASE-2-PLAN.md`.

### What was built

**On `kickoff` (PR #1):**

- `main` created with one empty commit (`e272b1b`, D-001): the repo was public and empty at the start gate.
- **Phase 0:** the saas-foundation v1.7.0 tree, read from the public template by `git` (tree hash `37c941c`, identical
  to the tag's tree, 314 files; D-004), `npm run new-project -- stackline 9400`, `billing` removed by the template's
  recipe (13 files; D-006). `notifications`, `sso`, `apikeys` kept unwired (D-007). CI as shipped.
- **PRD** (`docs/stackline/PRD.md`): personas, tool and contract model, taxonomy as data, renewal risk with notice
  deadlines on business days, shelfware, overlap, orphans, renewal calendar, consolidation scenario math, decisions and
  audit trail, CSV import contract and errors, roles mapped to the template's, the fake assist, acceptance criteria,
  non-goals, "Not verified", 13 Decisions for Shane. **56 worked examples** with hand-derived expected values.
- **Kit:** `CLAUDE.md`, this file, `DECISIONS.md`, `IMPLEMENTATION_PLAN.md` (phases 0 to 4 with exit criteria),
  `README.md` with a scope-honesty block, `PHASE-1-PLAN.md`.

**On `phase-1` (PR #2):**

- `config/stack/` (illustrative), `fixtures/golden/` (the 56 examples, committed in `e229737` before any engine code,
  SHA-256 manifest), `fixtures/assist/fake-model.json`.
- 18 pure engine files under `src/lib/stack/` (dates, business calendar, config, inventory, renewal, shelfware,
  overlap, orphans, renewal calendar, scenario, decisions, money, CSV, import preview, fake assist).
- `stack:lint`, `stack:eval`, `fixtures:check`, `test:stack`; `tools/oracle.py` (Python stdlib, `datetime`) with 1,000
  generated cases, seed 20261208; 8 test files under `tests/stack/`; 4 Phase 1 steps in CI's existing `ci` job.
- `PHASE-2-PLAN.md` with 4 Decisions for Shane.

### How the worked examples were checked

1. Derived by hand in the PRD, with the arithmetic shown.
2. Cross-checked by a throwaway Python script (not committed): every date and remainder matched.
3. Recomputed by a fresh agent that saw only the PRD: about 229 expected values, all matched, 0 mismatched; 1 must-fix
   (the taxonomy rule rejected its own `webinars` entry) and 15 should-fix wording points, all applied (D-019). The
   AI-04 findings separator and the keyword plurals changed after that review and were checked by hand only.
4. The engines reproduced all 56 on their first run (D-040). Agreement of these readings shows consistency, not that
   the rules are the right ones (PRD 15).

### Gate output

**Local (cloud session, branch `phase-1`), as printed:**

| Step | Exit | What it printed |
|---|---|---|
| `npm ci` | 1 | `Error: Failed to fetch sha256 checksum at https://binaries.prisma.sh/.../schema-engine.sha256 - 403 Forbidden (agent proxy: no rule or network setting allows this host)`; `npm error command sh -c prisma generate`. `node_modules/` installed. Not worked around (D-011) |
| `npm run lint` | 0 | `✖ 1 problem (0 errors, 1 warning)`: the template's unused `orgId` in `src/app/org-hooks.ts` |
| `npm run typecheck` | 2 | 177 `error TS` lines, the same count as on the bare Phase 0 tree; the first cause is `Cannot find module '@/generated/prisma/enums'` (the client `npm ci` could not generate). The Phase 1 files alone (`src/lib/stack`, `scripts/stack`, `tests/stack`) typecheck with exit 0 |
| `npm test` | 1 | `Test Files 39 failed \| 12 passed (51)`, `Tests 191 passed (191)`; the failures are the missing Prisma client and `Invalid environment: DATABASE_URL, AUTH_SECRET, APP_URL` (no database here) |
| `npm run build` | 1 | `Module not found: Can't resolve '@/generated/prisma/client'` |
| `npm run foundation:drift` | 0 | `foundation:drift: clean against v1.7.0 (modules removed: billing)` (against the real tag, fetched locally, not pushed; D-012) |
| `npm run foundation:check-modules` | 1 | `Error: spawnSync rsync ENOENT`: the session has no `rsync` |
| `npm run test:stack` | 0 | `Test Files 8 passed (8)`, `Tests 96 passed (96)` |
| `npm run stack:lint` | 0 | `stack:lint: 18 files under src/lib/stack, 0 problems` |
| `npm run stack:eval` | 0 | `stack:eval: 56 cases, 56 match, 0 differ` |
| `npm run fixtures:check` | 0 | `fixtures:check: 10 files, 0 problems` |
| `python3 -I tools/oracle.py --check` | 0 | `oracle: self-tests pass; 1000 cases, seed 20261208; cases match; answers match` |

**CI (GitHub Actions):**

| PR | Head | `ci (off)` | `modules-removed` |
|---|---|---|---|
| #1 | `227dcc7` (Phase 0 only) | success | success |
| #1 | `bdd8758` (Phase 0 + PRD + kit + Phase 1 plan; final head of `kickoff`) | success | success |
| #2 | `8b40952` (Phase 1 engines, tests, CI steps) | success | success |

In the `ci (off)` log for `8b40952`: `stack:lint: 18 files under src/lib/stack, 0 problems`, `stack:eval: 56 cases,
56 match, 0 differ`, `fixtures:check: 10 files, 0 problems`, the oracle line as above, vitest `Test Files 51 passed
(51)`, `Tests 480 passed | 20 skipped (500)`, Playwright `13 passed`. The head that adds this file is reported in the
PR body.

### What could not run here

- Prisma client generation, so the full typecheck, the template's database tests, the build and `check-modules`
  (table above). CI ran all of them.
- Not run anywhere: `npm run db:setup`, `seed:demo`, `dev`. Nothing was installed beyond `npm ci`.
- Port 9400 against your port table (D-003). Whether stackline is on the nightly merge loop's list.

### Decisions for Shane (defaults in force; no reply needed to accept): 21

From the PRD (section 17): 1 roles (D-020); 2 weekend deadlines move earlier (D-021); 3 risk window 20 business days,
inclusive (D-022); 4 shelfware thresholds (D-023); 5 several capabilities per tool, exempt flag (D-024); 6 scenario
money as run-rate, avoidable vs locked-in (D-025); 7 import all-or-nothing (D-026); 8 ISO and US dates (D-027);
9 decisions bound to a renewal date, latest wins (D-028); 10 modules: only `billing` removed (D-007); 11 `autoRenew:
false` same rule (D-030); 12 one holiday list (D-031); 13 illustrative values and names as written (D-032).

From the Phase 1 plan: Python oracle (D-033); JSON fixtures with manifest (D-034); 1,000 generated cases (D-035);
CI steps in the existing job (D-036).

From the Phase 2 plan: import duplicates against stored tools refused (D-044); slug tool ids (D-045); one IANA zone per
org for "now" (D-046); person-to-user link by email (D-047).

### You:

- **You:** read `docs/stackline/PRD.md` sections 6, 7, 9.2 and 17 first. Decisions 2, 3, 4 and 6 shape most worked
  examples; if you change one, say so before Phase 2 builds on the fixtures (each changed example is re-derived by hand).
- **You:** read `docs/stackline/PHASE-2-PLAN.md` and accept or change its four defaults.
- **You:** add port 9400 (stackline) to the port table in `~/.claude/CLAUDE.md` on your Mac.
- **You:** PRs #1 and #2 are drafts. Mark them ready when content; under D-009 the nightly loop may merge them when
  green (#1 first; #2 is stacked on it).
- **You:** add this row to saas-foundation's `CLONES.md` (adjust to what lands):
  `| stackline | [shanelabountyai/stackline](https://github.com/shanelabountyai/stackline) (public) | v1.7.0 | 2026-12-08 (Phase 0: tree copy of v1.7.0, no shared history, `billing` removed); martech stack and renewal auditor: overlap, shelfware, renewal risk on business days, orphans, consolidation scenario, preview-first CSV import, decision trail; port 9400; not deployed, synthetic only; Phase 1 pure engines + 56 golden cases |`
- **You:** model for Phase 2: Opus recommended (D-014); Fable if it is to run unattended through migrations and RLS.
