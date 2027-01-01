# NEXT

## ▶ 2026-12-30, independent pre-merge review of draft PR #11 (scheduled run, nobody watching). Branch `should-fix/2026-12-24`. **Ready for Shane to merge once CI is green on the last head.** **Not deployed.**

Reviewed `f6b076d` with a fresh agent (diff, PR body, `CLAUDE.md`, the review report): **0 must-fix, 1 should-fix (fixed), 6 nice.** The name rule reads only the signed-in org's tools; the sample holds only invented vendors and `example.com` addresses.

- **Fixed (D-096):** the help's own example `$48,000.00`, typed bare, is refused as `BAD_ROW_SHAPE`, and nothing said to quote it; now the help and that sentence do. The help says what an inactive owner does. Two tests in `tests/stack/import-help.test.ts` (both failed first). A tool cannot come back from retired as a duplicate: asserted in `stack-store.test.ts`. Axe and the 390 px width check now also run with both help lists open. Two wrong comments corrected.
- **Open, with options:** D-097 (a tool that already broke D-091's rules cannot be edited until its name is fixed). Not written into a row: the 1,000,000-character limit on pasted CSV is not in the help.
- **Gate, this cloud session:** `npm ci` exit 1 (`prisma generate`, `binaries.prisma.sh` 403; no stub, D-011, D-088) · `lint` 0 (0 errors, 1 template warning) · `stack:lint` 0 · `stack:eval` 0 (56 match, 0 differ) · `fixtures:check` 0 (10 files) · oracle 0 · `test:stack` 0 · `foundation:drift` 0 (clean) · `stack:demo-numbers` 0 · `typecheck` 2 (192 errors, all from the missing client) · `npm test` 1 (`42 failed | 16 passed (58)` files, `221 passed`; the failures need the client) · `build` 1 (missing client).
- **CI at `1b5cd4c`:** `ci (off)` success (vitest `528 passed | 26 skipped`, Playwright `18 passed`, both 390 px runs with the help lists open) and `modules-removed` success. The head after it is in the PR comment.
- **Not verified:** the interface was not rendered in this session; the RLS enforce leg; a screen reader.
- **You:** merge PR #11 (no migration).
- **You:** answer D-097, or leave the default.

## ▶ 2026-12-24, the review's remaining cheap should-fix items (scheduled run, nobody watching). Branch `should-fix/2026-12-24`, one draft PR → `main`. **Not deployed.**

Cut from `main` at `823fb1c`. Report: `docs/reviews/five-lens-2026-12-15.md` (new last section, "What the should-fix run did").

- **Built (4 of 4 cheap items):**
  - Item 6, rest: a tool edit applies the import's vendor and product rules: at most 80 characters, and not the vendor
    and product of another active tool (`toolNameIssue` in `src/lib/stack/importer.ts`; `editStackTool`; the edit
    form's `maxLength` 200 → 80). `tests/stack/edit-names.test.ts`: 5 tests, **5 failed first**, 5 pass. One store
    test added to `tests/integration/stack-store.test.ts` (CI only). D-091.
  - Item 7, rest: dated "since Phase 3" notes at the three stale PRD annotations. D-092.
  - Item 10, rest: a polite live region announces the import preview's result (WCAG 4.1.3), asserted in
    `e2e/stack-flow.spec.ts` (CI only). D-094.
  - Item 11: the import page lists accepted values per column and the taxonomy's capability ids, offers **Download a
    sample CSV** (`public/samples/stackline-import-sample.csv`, the PRD 11.2 file byte for byte), and shows each
    problem as a sentence with its code beside it. `tests/stack/import-help.test.ts`: 5 tests. `docs/DEMO.md` step 5
    points at the sample. D-093.
  - Items 15 and 16: options added to the report; 14 already had them. D-095.
- **Nothing changed** in scoring, renewal rules, golden cases, expected values or worked examples. No migration, no new
  dependency, no template-owned file, no `CLAUDE.md` edit.
- **Gate, this cloud session, this branch** (`npm ci` was run once before any change):

  | Command | Result |
  |---|---|
  | `npm ci` | exit 1 at `prisma generate`: `binaries.prisma.sh` 403 from the agent proxy (known, D-011); packages installed |
  | `npm run lint` | exit 0, `✖ 1 problem (0 errors, 1 warning)` (the template's `org-hooks.ts`) |
  | `npm run stack:lint` | exit 0, `stack:lint: 18 files under src/lib/stack, 0 problems` |
  | `npm run stack:eval` | exit 0, `stack:eval: 56 cases, 56 match, 0 differ` |
  | `npm run fixtures:check` | exit 0, `fixtures:check: 10 files, 0 problems` |
  | `python3 -I tools/oracle.py --check` | exit 0, `oracle: self-tests pass; 1000 cases, seed 20261208; cases match; answers match` |
  | `npm run test:stack` | exit 0, `Test Files 13 passed (13)`, `Tests 126 passed (126)` (`main`: 11 files, 116 tests) |
  | `npm run foundation:drift` | exit 0, `foundation:drift: clean against v1.7.0 (modules removed: billing)` (after fetching the template tag locally, as `CLAUDE.md` says; the first try failed with `fatal: bad revision 'v1.7.0'` because the tag was not fetched) |
  | `npm run stack:demo-numbers` | exit 0, output identical to `main`'s |
  | `npm run typecheck` | exit 2, 192 errors, the same set as `main` (compared with line numbers removed), all from the missing generated client |
  | `npm run build`, `npm test`, `npm run test:e2e` | not run: they need the generated Prisma client and Postgres 17, neither available here. CI is the gate |

- **CI:** each check's result is in the pull request body.
- **Not verified:** anything rendered (the import page's new panel, the sample download, the live region, the
  sentences) outside CI's Playwright run and axe scan; the new store test outside CI; how a screen reader actually
  speaks the live region.
- **Open:** review items 4 (settled, D-090), 5 (repository variable), 14 (Decision 4), 15 and 16 (options), the
  `CLAUDE.md` lines and PRD `:603` from item 7, and every NICE item.
- **You:** review the draft PR; if CI is green and you agree, let the nightly merge loop take it (D-009), or merge it.
- **You:** pick an option for item 14 (Decision 4), 15 and 16 in the report, or leave them.
- **You:** set `RLS_ENFORCE=1` and re-run CI when you can look at a failure (item 5, D-089).
- **You:** update `CLAUDE.md` yourself if you agree (`seed:stack` for local setup, the stale "current phase plan" line,
  the D-055 billing `DROP TABLE` note).

## ▶ 2026-12-15, post-merge five-lens review and fixes (scheduled run, nobody watching, Fable). Branch `review/five-lens-2026-12-15`, one draft PR → `main`. **Not deployed.**

**Verdict on `main` as merged (`edf8a2b`):** sound for what it claims (engines, golden cases and the seeded demo hold;
no lens found a blocker), with two documentation honesty problems and one repository-hygiene problem that open PR #8
already fixes. Report: `docs/reviews/five-lens-2026-12-15.md`.

- **Findings:** 25 items. MUST-FIX 3, SHOULD-FIX 13 (8 cheap, 5 not), NICE 9.
- **Fixed here:** must-fix 2 and 3 (CLOSEOUT and README said more than was checked; the template's README sat inside
  ours), and should-fix 6 (bounds, engine part), 7 (part), 8, 9, 10 (titles), 12, 13 (recorded). D-081 to D-089.
- **Not fixed here:** must-fix 1 (audit records of other projects in this public repo) is open PR #8's subject and is
  left to it (D-081). Should-fix 4, 5, 11, 14, 15, 16, the rest of 7 and 10, and every NICE item are open, with options
  in the report (D-087, D-089).
- **Nothing changed** in scoring, renewal rules, golden cases, expected values or worked examples. No migration, no
  new dependency, no template-owned file.
- **When this was written `main` had two open pull requests the preflight did not list:** #7 (draft, this file only)
  and #8 (ready). This branch conflicts with #8 at the end of `DECISIONS.md` (it adds D-080 there; this branch starts
  at D-081) and with #7 at the top of this file. Keep both sides in each.
- **Gate, this cloud session, `main` then this branch** (no Prisma stub was used, D-088):

  | Command | `main` (`edf8a2b`) | this branch |
  |---|---|---|
  | `npm ci` | exit 1 (`prisma generate`: `binaries.prisma.sh` 403; packages installed) | not re-run (no dependency change) |
  | `npm run lint` | exit 0, `✖ 1 problem (0 errors, 1 warning)` (the template's) | exit 0, the same line |
  | `npm run typecheck` | non-zero, 192 errors, all from the missing generated client | non-zero, the same 192 (lists compared) |
  | `npm run stack:lint` | exit 0, `18 files under src/lib/stack, 0 problems` | exit 0, the same line |
  | `npm run stack:eval` | exit 0, `56 cases, 56 match, 0 differ` | exit 0, `56 cases, 56 match, 0 differ` |
  | `npm run fixtures:check` | exit 0, `10 files, 0 problems` | exit 0, `10 files, 0 problems` |
  | `python3 -I tools/oracle.py --check` | exit 0, `self-tests pass; 1000 cases, seed 20261208; cases match; answers match` | exit 0, the same line |
  | `npm run test:stack` | exit 0, `Test Files 9 passed (9)`, `Tests 107 passed (107)` | exit 0, `Test Files 11 passed (11)`, `Tests 116 passed (116)` |
  | `npm run stack:demo-numbers` | exit 0 | exit 0, output identical to `main`'s |
  | `npm run foundation:drift` | exit 0, `clean against v1.7.0 (modules removed: billing)` | exit 0, the same line |
  | `npm run foundation:check-modules` | exit 1, `spawnSync rsync ENOENT` | exit 1, the same |
  | `npm run build` | exit 1, `Can't resolve '@/generated/prisma/client'` | exit 1, the same |
  | `npm test` | exit 1: `42 failed \| 12 passed (54)` files, the failures from the missing client or environment; `Tests 200 passed` | exit 1: `42 failed \| 14 passed (56)` files, `Tests 209 passed` (the two new files pass) |
  | `npm run test:e2e` | not run: no client, no Postgres 17 | not run |

- **CI** is the gate for everything in the last four rows and for the page changes; its result per check is in the
  pull request body, not here, so that recording it does not start another run.
- **Not verified:** anything rendered (titles, the retired tool page, the landing heading) outside CI's Playwright;
  RLS under an enforcing role (never run for stackline); whether the weaknesses described in the `audit/` files are
  still open in those other projects; the interface for lens 5 (code and CSS only).
- **You:** merge PR #8 first (it removes the other projects' audit records from this public repo), then decide whether
  the copies left in git history matter to you.
- **You:** review this branch's draft PR; when merging, keep both sides of the two conflicts named above. Then close or
  merge draft PR #7.
- **You:** set the repository variable `RLS_ENFORCE=1` and re-run CI once, at a time you can look at a failure (D-089).
- **You:** pick an option for people and integrations (D-087) and for the renewal-date-passed list (report, decision 4).
- **You:** update `CLAUDE.md` yourself if you agree: local setup should say `seed:stack`, the "current phase plan" line
  is stale, and D-055's billing `DROP TABLE` note belongs there (D-089).
## ▶ 2026-12-14, project closed. Nothing open.

PR #6 merged (`edf8a2b`). The build log (https://claude.ai/artifact/28KeGV3xfBwcBuoMEQjFMj) has a stackline row,
rank 32, shipped, with PRD, repo, write-up (`docs/stackline/CLOSEOUT.md`), brief and demo links; no live link.

## ▶ 2026-12-14, closure complete. Branch `closeout-brief`, draft PR #6.

All four closure items exist: demo script (`docs/DEMO.md`), exec brief
(https://claude.ai/artifact/ARCe8oYE8Bp4mnw9Rhiie5, private; its first-person closing sections are drafts to edit),
LinkedIn posts 203 and 204 in the Lab Intelligence Ledger (https://claude.ai/artifact/Ai5xKScgT2sWtqXRQ1ZA8i, D-079),
and the cost review (D-078: nothing deployed, nothing can bill). PRs #1 to #5 are merged.

- **You:** merge PR #6.
- **You:** add a stackline row to the build log (https://claude.ai/artifact/28KeGV3xfBwcBuoMEQjFMj); it has none.

## ▶ 2026-12-11, Phase 4 built on PHASE-4-PLAN's defaults (scheduled run, nobody watching, Opus). Branch `phase-4`, draft PR #5 → `phase-3`. **Not deployed.**

**Next: nothing in this phase.** Phase 4 is the last phase in `IMPLEMENTATION_PLAN.md`; its four exit criteria pass in
CI. What remains is Shane's: reviews and merges of the stacked PRs, and his own closeout pieces (D-071).

- **Built:** `npm run stack:demo-numbers` (pure, prints every quoted figure, D-073); `npm run seed:stack` /
  `seed:stack:test` (template demo seed, then the PRD 4.3 inventory in Acme Studio, `asOf` 2027-03-01, idempotent,
  no `asSystem`, D-068 to D-072, D-074); `tests/integration/stack-seed.test.ts` (3 tests); `docs/DEMO.md` (7 steps);
  `e2e/stack-demo.spec.ts` (D-075); README product sections (scope-honesty block unchanged); `docs/stackline/CLOSEOUT.md`.
- **Decided:** D-068 to D-073 (plan defaults), D-074 to D-077 (build). D-077 corrects D-076: the seeded org previews
  the PRD 11.2 file as `9 data rows · 9 with errors · 7 warnings · 0 would be added`.
- **Exit criteria:** (1) seed idempotent and refuses a cloud database: `stack-seed.test.ts`, 3 pass in CI; (2) the demo
  script end to end on seeded data: `stack-demo.spec.ts` passes in CI; (3) every README and DEMO.md number names
  `npm run stack:demo-numbers`, `npm run stack:eval` or `tools/oracle.py --check`; (4) CI green.
- **CI:** PR #5 run 48878988813 at `d9e4934`: `ci (off)` success (vitest `Test Files 54 passed (54)`, `Tests 506
  passed | 26 skipped (532)`; Playwright `18 passed (28.7s)`), `modules-removed` success. Three earlier runs on
  this branch failed and were fixed: 48877022588 (INV-32 read a seed comment as an `asSystem` call), 48877556266 (the
  demo spec clicked Mail before the inventory loaded), 48878232806 (the quoted import figure was wrong, D-077).
- **Gate, this cloud session:** `npm ci` exit 1 (`prisma generate`, `binaries.prisma.sh` 403, D-011); `npm run lint`
  exit 0 (`✖ 1 problem (0 errors, 1 warning)`, the template's); `stack:lint` `18 files under src/lib/stack, 0
  problems`; `stack:eval` `56 cases, 56 match, 0 differ`; `fixtures:check` `10 files, 0 problems`; oracle `1000 cases,
  seed 20261208; cases match; answers match`; `test:stack` `Tests 107 passed (107)`; `foundation:drift` clean;
  `typecheck` exit 1 (192 errors, all the missing generated client); `npm run build` exit 1 (`Can't resolve
  '@/generated/prisma/enums'`). Not run here: `npm test`, `test:e2e` (no client, no Postgres 17); CI ran them.
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations, so the nightly loop leaves it.
- **You:** add port 9400 to `~/.claude/CLAUDE.md`'s port table if it is not there (D-003; a cloud run cannot read it).
- **You:** if you want them, the executive brief, LinkedIn drafts and cost review are yours to write (D-071).
- **You:** try the demo on your laptop: `npm run seed:stack`, `DEMO_MODE=1 npm run dev`, then `docs/DEMO.md`.

## ▶ 2026-12-11, Phase 3 finished (scheduled run, nobody watching, Opus). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: Phase 4 on branch `phase-4`** (built in the same run on `PHASE-4-PLAN.md`'s defaults; see that branch's
`NEXT.md`). Phase 3 is done.

- **Built:** step 3.8's axe scan. `@axe-core/playwright` 4.14.1 is a dev dependency (D-056, D-065); `check` in
  `e2e/stack-pages.spec.ts` runs `new AxeBuilder({ page }).analyze()` on every stack page at 390 px, light and dark,
  with `expect.soft` so one run reports every page (D-066). **Result: 0 violations on 8 pages × 2 schemes (16 scans)**,
  so no style or markup change was needed (D-067). Step 3.9: `docs/stackline/PHASE-4-PLAN.md`, defaults D-068 to D-073.
- **Decided in chat:** Shane confirmed PRD section 17 defaults 1 to 13 (D-064); PRD section 17 says so. No engine change.
- **CI:** run 48875097739 at `c77f5eb`: `ci (off)` success (vitest `Test Files 53 passed (53)`, `Tests 503 passed |
  26 skipped (529)`; Playwright `17 passed (32.9s)`, including both `stack pages at 390 px` tests with the scan),
  `modules-removed` success.
- **Gate, this cloud session:** `npm ci` exit 1 (`prisma generate`: `binaries.prisma.sh` 403 from the agent proxy,
  D-011; packages installed). `npm run lint` exit 0 (`✖ 1 problem (0 errors, 1 warning)`, the template's);
  `npm run stack:lint` `stack:lint: 18 files under src/lib/stack, 0 problems`; `npm run stack:eval` `stack:eval: 56
  cases, 56 match, 0 differ`; `npm run fixtures:check` `fixtures:check: 10 files, 0 problems`; `python3 -I
  tools/oracle.py --check` `oracle: self-tests pass; 1000 cases, seed 20261208; cases match; answers match`;
  `npm run test:stack` `Tests 107 passed (107)`; `npm run foundation:drift` `clean against v1.7.0 (modules removed:
  billing)`. `npm run typecheck` exit 2 (191 errors, all from the missing generated client). Not run here: `npm test`,
  `npm run build`, `npm run test:e2e` (no Prisma client, no Postgres 17); CI ran them.
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.8 built except the axe scan (Sonnet). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: finish step 3.8 (the axe scan), then 3.9** (`PHASE-4-PLAN.md`, stop).

- **You:** run `npm i -D @axe-core/playwright` (D-056). The session's permission check denied the install. Then add to
  `check` in `e2e/stack-pages.spec.ts`: `const { violations } = await new AxeBuilder({ page }).analyze();` and
  `expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), name).toEqual([]);`
  with `import AxeBuilder from '@axe-core/playwright';`. Exit criterion 3 is not met until that scan passes.
- **Built:** `e2e/stack-fixture.ts` (D-063), `e2e/stack-flow.spec.ts` (exit criteria 1 and 2), `e2e/stack-pages.spec.ts`
  (every stack page at 390 px, light and dark, no sideways scroll, screenshots into `test-results/`). Fixed in
  `src/app/stack.css`: radios and checkboxes took the text-field height and padding and sat above their labels; and the fact lists sized their label column to the longest label, which
  scrolled the scenario page sideways with CI's fonts (first CI run on 0e0bdf7 failed on it).
- **Gate, local:** `npm run test:e2e -- --workers=1`: `17 passed`; `npm run typecheck` exit 0; `npm run lint`
  `✖ 1 problem (0 errors, 1 warning)`, the template's; `foundation:drift` clean. Not run: full `npm test`.
- **Seen, not fixed:** with 5 local workers, `demo.spec.ts` and `security-pages.spec.ts` both run the demo seed at once
  and one fails on `Org_slug_key`. Both are template specs; one worker passes.
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.7 built (Sonnet, Shane at the keyboard). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: step 3.8 of `docs/stackline/PHASE-3-PLAN.md`** (e2e for exit criteria 1 and 2 against a production build, and
the axe scan, `@axe-core/playwright` per D-056, on every stack page at 390 px). Run on Sonnet (D-057). The e2e needs
stack data and screenshots are still owed.

- **Built:** `src/app/stack/assist.ts` (flag and fake model); a capability suggestion on the import preview for each
  unrecognised capability text; a renewal brief draft on an active tool's page; each labelled "fake model" or
  "template". Off unless the keywords document has `"assist": true` (D-062).
- **Gate, local:** `npm run typecheck`, `npm run lint` (`✖ 1 problem (0 errors, 1 warning)`, the template's) and
  `npm run build` exit 0; stack-store, `tests/stack` and invariants: `Test Files 35 passed (35)`,
  `Tests 311 passed | 26 skipped (337)`; `stack:lint`, `stack:eval`, `fixtures:check` and `foundation:drift` exit 0.
  Not run: full `npm test`, `test:e2e`, no browser check.
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.6 built (Sonnet, Shane at the keyboard). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: step 3.7 of `docs/stackline/PHASE-3-PLAN.md`** (assist behind its flag: categorise suggestion on the import
preview, renewal brief on the tool page, each labelled "fake model" or "template"). Run on Sonnet (D-057).

- **Built:** `stack/settings/page.tsx` (`org.update` only: each current document with its version, folded) and
  `form.tsx` (the chosen JSON file is read in the browser and posted to `saveConfigVersion`).
- **Gate, local:** `npm run typecheck`, `npm run lint` (`✖ 1 problem (0 errors, 1 warning)`, the template's) and
  `npm run build` exit 0 (route `/o/[org]/stack/settings` listed); stack-store, `tests/stack` and invariants:
  `Test Files 35 passed (35)`, `Tests 310 passed | 26 skipped (336)`; `stack:lint` and `foundation:drift` exit 0.
  Not run: full `npm test`, `test:e2e`, no browser check (step 3.8 covers it).
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.5 built (Sonnet, Shane at the keyboard). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: step 3.6 of `docs/stackline/PHASE-3-PLAN.md`** (configuration: current documents with versions, replace by
uploading JSON through `saveConfigVersion`). Run on Sonnet (D-057).

- **Built:** `stack/calendar/page.tsx` (one section per month with its total) and `stack/scenario/page.tsx` (GET form,
  picks in the query string, the PRD 9.2 outputs, nothing saved; no result panel until a tool is picked).
- **Gate, local:** `npm run typecheck`, `npm run lint` (`✖ 1 problem (0 errors, 1 warning)`, the template's) and
  `npm run build` exit 0 (both routes listed); `npm test -- tests/integration/stack-store.test.ts tests/stack
  tests/invariants`: `Test Files 35 passed (35)`, `Tests 310 passed | 26 skipped (336)`; `stack:lint` 0 problems;
  `foundation:drift` clean. Not run: full `npm test`, `test:e2e`, no browser check (no stack data until the Phase 4
  seed; step 3.8 covers it).
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.4 built (Sonnet, Shane at the keyboard). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: step 3.5 of `docs/stackline/PHASE-3-PLAN.md`** (renewal calendar by month; scenario builder by query string,
nothing saved). Run on Sonnet (D-057).

- **Built:** `stack/import/page.tsx` (`org.update` only) and `form.tsx`: upload or paste, preview with file and per-row
  errors and warnings, commit enabled only for an unchanged, clean preview (the server re-checks, D-026).
- **Gate, local:** `npm run typecheck`, `npm run lint` (`✖ 1 problem (0 errors, 1 warning)`, the template's) and
  `npm run build` exit 0 (route `/o/[org]/stack/import` listed); stack-store, `tests/stack` and invariants:
  `Test Files 35 passed (35)`, `Tests 310 passed | 26 skipped (336)`; `stack:lint` 0 problems; `foundation:drift` clean.
  Not run: full `npm test`, `test:e2e`, and the page was not exercised in a browser (no stack data until the Phase 4
  seed; step 3.8's e2e covers the flow).
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 step 3.3 built (Opus, Shane at the keyboard). Branch `phase-3`, draft PR #4 → `phase-2`.

**Next: step 3.4 of `docs/stackline/PHASE-3-PLAN.md`** (import: paste or upload, preview, commit only when allowed).
Run on Sonnet (D-057).

- **Built:** `stack/tools/page.tsx` (inventory: every tool, active and retired, renewal status pill, owner, renewal date,
  annual cost); `stack/tools/[slug]/page.tsx` (header with status, facts panel, findings panel with shelfware, orphan
  and overlap, decision trail newest first with "superseded by #n", record-a-decision form only when `mayDecide`
  allows, edit form for `org.update`); `viewerActor(ctx)` in the store; the empty-owner wrapper (D-061).
- **Gate, local:** `npm run typecheck` exit 0; `npm run lint` exit 0 (`✖ 1 problem (0 errors, 1 warning)`, the
  template's); `vitest run tests/integration/stack-store.test.ts tests/stack tests/invariants` exit 0,
  `Test Files 35 passed (35)`, `Tests 310 passed | 26 skipped (336)`; `npm run build` exit 0 (routes
  `/o/[org]/stack/tools` and `/o/[org]/stack/tools/[slug]` listed). The invariant FR-06 caught `await params` before
  `requireOrg` on the tool page on the first run; fixed. Not run: full `npm test`, `test:e2e`, and no screenshot (no
  stack data to render until the Phase 4 seed; step 3.8 takes them).
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 steps 3.0 to 3.2 built (Opus, Shane at the keyboard). Branch `phase-3`, draft PR → `phase-2`.

**Next: step 3.3 of `docs/stackline/PHASE-3-PLAN.md`** (inventory table and tool page), built to
`docs/stackline/DESIGN-BRIEF.md` with the pieces in `src/app/o/[org]/stack/ui.tsx` (`StackPage`, `StatusPill`, `Money`,
`ToolLink`, `namesOf`). Run on Sonnet (D-057).

- **Built:** design brief (step 3.0, D-058) and `src/app/stack.css`; calendar `asOf` pins "now" (D-059, +1 integration
  test); `StackPage` frame instead of a stack layout (D-060); dashboard with the four finding lists and count tiles;
  org nav "Stack" link; org home redirects to the dashboard (template onboarding e2e assertion updated to match).
- **Gate, local:** `npm run typecheck` exit 0; `npm run lint` exit 0 (`✖ 1 problem (0 errors, 1 warning)`, the template's
  as before); `vitest run tests/integration/stack-store.test.ts tests/stack` exit 0, `Test Files 10 passed (10)`,
  `Tests 117 passed (117)`; `npm run build` exit 0. Not run: full `npm test`, `test:e2e` (CI owns the sweep), and no
  screenshot yet: there is no stack data to render until the Phase 4 seed; step 3.8 takes them.
- **CI:** PR #4 run 48199756797 at `56ac004`: `ci (off)` pass (4m9s, includes the e2e with the updated onboarding spec), `modules-removed` pass.
- **You:** the brief's three decisions (direction, dark mode, app-wide element styles) stand at their defaults unless you
  change them.
- **You:** merge PR #3 (Phase 2) when ready; it touches migrations.

## ▶ 2026-12-08, Phase 3 decisions answered. Branch `phase-3` (cut from `phase-2`), no code yet.

PHASE-3-PLAN decision 1 is yes: add `@axe-core/playwright` (D-056); decisions 2 to 4 keep their defaults. Phase 3 runs
on Sonnet (D-057). **Next: step 3.1 of `docs/stackline/PHASE-3-PLAN.md`.** Open a draft PR `phase-3` → `phase-2` with the
first code commit.

- **You:** merge PR #3 (Phase 2) when you are ready; it touches migrations, so the nightly loop leaves it.


## ▶ 2026-12-08, Phase 2 built (Opus, Shane at the keyboard). Branch `phase-2`, draft PR against `phase-1`. **Not deployed.**

**Next: Phase 3 (UI), not started.** Its plan is `docs/stackline/PHASE-3-PLAN.md`; decision 1 there (add
`@axe-core/playwright`) needs your yes before Phase 3 can claim its accessibility criterion. This PR touches Prisma
migrations, so you merge it (D-009).

### What was built

- **Schema** `prisma/schema/stack.prisma`: 6 org-owned tables (`StackPerson`, `StackTool`, `StackIntegration`,
  `StackDecision`, `StackImportBatch`, `StackConfigVersion`), back-relations on `// app` lines in `core.prisma`.
  No status, deadline, days-left, finding or savings column. Contract and capabilities are tool columns; the org's zone
  is a calendar-document field (D-050).
- **Migrations** `*_stack_init` (tables, CHECKs for the closed sets, `stack_append_only` trigger on decisions and
  config versions, D-051; billing DROPs removed, D-055) and `*_rls_policies_stack` (generated, 24 tables).
- **Engines** (pure): `previewImport` takes stored tools, so an active match is `DUPLICATE_TOOL` with `toolId`
  (D-044, D-052); `slugFor` (D-045). 56/56 golden unchanged.
- **Store** `src/app/stack/store.ts`: `loadStack`/`stackView` (rows to engine types, "now" as the org's civil date
  through `Intl`, D-046), `decide`, `previewStackImport`, `commitStackImport`, `editStackTool`, `saveConfigVersion`.
- **Actions** `src/app/o/[org]/stack/actions.ts`: `previewImport`, `commitImport`, `recordDecision`, `editTool`,
  `saveConfigVersion` (D-053). Export hooks and harness rows for all 6 tables.
- **Tests:** `tests/stack/structure.test.ts` (8), `tests/integration/stack-store.test.ts` (9), 3 engine tests.

### Exit criteria (IMPLEMENTATION_PLAN Phase 2)

| # | Criterion | Evidence |
|---|---|---|
| 1 | No derived column; orgId, RLS, export, harness row for every table | structure test, 8 pass (with a planted-column control) |
| 2 | `StackDecision` refuses UPDATE and DELETE | integration test: both raise `StackDecision is append-only`; deleting a tool with decisions raises; org delete cascades |
| 3 | Reference inventory stored and read back gives stack:eval's OV, OR, CAL, CS | integration test: every case of the four families, count-checked |
| 4 | IM file previews as IM-10 and writes nothing; corrected file commits | integration test: IM-01 to IM-10 match, 0 rows written; 3 rows commit; recommit refused as `DUPLICATE_TOOL` |
| 5 | Non-owner member gets `NOT_ALLOWED`; another org's row is `notFound()` like a missing id | integration test through the `recordDecision` action and the store; INV-04 in the harness |
| 6 | Template invariants pass with the new actions discovered | `tests/invariants`: 25 files pass; a test asserts the 5 stack actions are discovered |
| 7 | CI green incl. `prisma migrate deploy` on Postgres 17; Phase 3 plan written | PR #3 run 48158806571 at `adcd7ca`: `ci (off)` pass (`All migrations have been successfully applied.`, vitest `53 passed (53)` / `501 passed \| 26 skipped (527)`, `stack:eval: 56 cases, 56 match, 0 differ`, Playwright `13 passed`), `modules-removed` pass; plan written |

### Gate output (local, laptop, branch `phase-2`), as printed

| Step | Exit | What it printed |
|---|---|---|
| `npm run lint` | 0 | `✖ 1 problem (0 errors, 1 warning)` (the template's unused `orgId`, as in Phase 1) |
| `npm run typecheck` | 0 | no errors |
| `npm test` | 0 | `Test Files 53 passed (53)`, `Tests 501 passed \| 26 skipped (527)` |
| `npx vitest run tests/invariants` | 0 | `Test Files 25 passed (25)`, `Tests 193 passed \| 26 skipped (219)` |
| `npm run foundation:drift` | 0 | `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| `npm run foundation:check-modules` | 0 | `modules removed (billing, notifications, sso, apikeys): validate, generate, typecheck, unit tests, build and drift all pass` |
| `npm run stack:lint` | 0 | `stack:lint: 18 files under src/lib/stack, 0 problems` |
| `npm run stack:eval` | 0 | `stack:eval: 56 cases, 56 match, 0 differ` |
| `npm run fixtures:check` | 0 | `fixtures:check: 10 files, 0 problems` |
| `python3 -I tools/oracle.py --check` | 0 | `oracle: self-tests pass; 1000 cases, seed 20261208; cases match; answers match` |

Not run locally: `npm run build` with the full module set and `npm run test:e2e` (no UI changed; laptop rule: CI owns
the sweep). `db:migrate:test` applied both migrations to the local `stackline_test`.

### You:

- **You:** review the Phase 2 PR and merge it when CI is green (it touches migrations, so the nightly loop leaves it).
- **You:** answer PHASE-3-PLAN decision 1 (`@axe-core/playwright` as a dev dependency); the other three defaults stand
  unless you change them.
- **You:** still open from Phase 1: PRs #1 and #2 are drafts; the `CLONES.md` row. (Port 9400 is now in your port table.)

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
