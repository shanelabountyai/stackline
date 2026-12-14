# stackline closeout

Written 2026-12-11 at the end of Phase 4, in a scheduled run with nobody watching (PHASE-4-PLAN step 4.7, D-071).
**stackline is not deployed and nobody has used it.** Everything in it is synthetic. This note says what was built,
what was checked and how, and what was not. A number here was printed by a command named beside it, or is a count of
files or commits in this repository.

## What was built

| Phase | Branch, pull request | What |
|---|---|---|
| 0 | `kickoff`, #1 → `main` | A tree copy of saas-foundation v1.7.0 (port 9400, `billing` removed), the PRD with 56 hand-derived worked examples, the kickoff kit |
| 1 | `phase-1`, #2 → `kickoff` | Pure engines in `src/lib/stack/`, illustrative rules in `config/stack/`, golden fixtures, `stack:lint`, `stack:eval`, `fixtures:check`, a Python stdlib oracle |
| 2 | `phase-2`, #3 → `phase-1` | `prisma/schema/stack.prisma` (org-owned tables, RLS, export hooks, append-only trigger on decisions and configuration versions), the store, five server actions. Touches migrations: Shane merges it |
| 3 | `phase-3`, #4 → `phase-2` | The pages: dashboard, inventory and tool page, import, calendar, scenario, configuration, the assist behind its flag; the design brief; e2e for the import-to-decision flow, the figures, and 390 px with an axe scan |
| 4 | `phase-4`, #5 → `phase-3` | `npm run seed:stack`, `npm run stack:demo-numbers`, `docs/DEMO.md`, the demo e2e, the README, this note |

Judgment calls are rows D-001 to D-077 of `docs/stackline/DECISIONS.md`.

## What was checked, and how

| Claim | Evidence |
|---|---|
| The engines reproduce every worked example | `npm run stack:eval`: `stack:eval: 56 cases, 56 match, 0 differ` (this session and every CI run) |
| No forbidden import or token in the engines | `npm run stack:lint`: `stack:lint: 18 files under src/lib/stack, 0 problems` |
| The golden fixtures are unchanged | `npm run fixtures:check`: `fixtures:check: 10 files, 0 problems` |
| A second implementation agrees on business days | `python3 -I tools/oracle.py --check`: `oracle: self-tests pass; 1000 cases, seed 20261208; cases match; answers match` |
| The engine unit tests pass | `npm run test:stack`: `Tests 107 passed (107)` |
| The template is unedited | `npm run foundation:drift`: `foundation:drift: clean against v1.7.0 (modules removed: billing)` |
| Schema, store, invariants, seed | CI vitest on PR #5, run 48878988813 at `d9e4934`: `Test Files 54 passed (54)`, `Tests 506 passed \| 26 skipped (532)`, including `tests/integration/stack-seed.test.ts (3 tests)` |
| The flows, the figures, 390 px and the axe scan | CI Playwright on PR #4: run 48875097739 at `c77f5eb`, `17 passed`; axe reported 0 violations on 8 stack pages in light and dark (D-067) |
| The demo script works on the seeded data | same run: Playwright `18 passed (28.7s)`, including `stack-demo.spec.ts › the demo script on the seeded Acme Studio inventory` |
| Every quoted figure | `npm run stack:demo-numbers` (output below) |

`npm run stack:demo-numbers`, as printed in this session:

```
stack:demo-numbers: reference inventory (PRD 4.3), now 2027-03-01, no decisions, illustrative rules in config/stack/
tools: 8 (7 active, 1 retired); people: 4; integrations: 6
overlap: 3 capabilities, 5 distinct tools, $153,600.00
shelfware: 3 flagged, $36,840.00 idle seats
renewal: 1 at risk or missed
orphans: 2
calendar: active tools renewing up to 2027-08-28: $93,600.00
scenario remove=sendquill: run-rate $18,000.00, avoidable $18,000.00, locked in $0.00
import IM file in an org with no tools (IM-10): 9 data rows · 6 with errors · 3 warnings · 3 would be added
import IM file in the seeded org: 9 data rows · 9 with errors · 7 warnings · 0 would be added · commit blocked
after Ben Okafor records "renegotiate" on Mail: ACCEPTED, Mail decided, 0 at risk or missed
```

(Detail lines under each heading are left out here; run the command to see them.)

## What was not checked

- **Not deployed.** No hosting project, domain, environment variable or secret exists for stackline. Merging `main`
  deploys nothing: `vercel.json` came with the template, and whether a hosting project is linked cannot be checked
  from a cloud session.
- **The cloud sessions could not run the full gate.** `npm ci`'s `postinstall` (`prisma generate`) is refused there
  (`binaries.prisma.sh`, HTTP 403; D-011), so typecheck, `npm test`, the build and the e2e ran only in CI.
- **Accessibility beyond the scan.** No screen reader, keyboard walk-through or manual review. An axe scan checks what
  axe's rules check.
- **Whether the rules fit a real team.** The thresholds, risk window, holidays, taxonomy and keyword table are
  illustrative (PRD 15). Agreement between the engines, the golden cases and the oracle shows the arithmetic is
  consistent, not that the rules are the right ones.
- **The invented names** were not searched against any trademark or company register (D-016).
- **Real exports.** The CSV columns are shaped for the examples; no real vendor or finance export has been imported.
- **Port 9400** against Shane's port table, which is on his machine.
- **LinkedIn posts** 203 and 204 are in the Lab Intelligence Ledger, https://claude.ai/artifact/Ai5xKScgT2sWtqXRQ1ZA8i (D-079). The cost review is D-078 (nothing deployed, nothing can bill).
- **The executive brief** exists: `Stackline in Brief`, https://claude.ai/artifact/ARCe8oYE8Bp4mnw9Rhiie5 (private artifact,
  2026-12-14). Its numbers (56 cases, 1,000 oracle cases, 0 stored derived columns, 78 decisions) were re-run or counted
  that day. The "how I work" and "what comes next" paragraphs are first-person drafts for Shane to rewrite.

## Release notes

stackline v1 (unreleased; not deployed):

- Inventory of martech tools and contracts with capabilities from a data taxonomy, owners, seats and integrations.
- Findings computed on read: overlap per capability, shelfware by seat thresholds, renewal risk inside a
  business-day window before the notice deadline, orphaned tools.
- Renewal calendar by month; a consolidation scenario that shows run-rate removed, avoidable and locked-in amounts,
  broken integrations, capability gaps and remaining overlaps, shared by URL and never saved.
- Preview-first, all-or-nothing CSV import with per-row errors and warnings.
- Keep / renegotiate / cut decisions bound to one renewal date, append-only, with the trail and the audit log.
- Rules replaced by uploading a validated JSON document; every version kept; an optional pinned "as of" date.
- An assist that drafts a renewal brief and suggests capabilities, on a fake model and a template only, off unless
  turned on, never changing anything by itself.
- A demo seed and click-through (`npm run seed:stack`, `docs/DEMO.md`).
