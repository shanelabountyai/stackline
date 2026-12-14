# stackline Phase 1 plan: pure engines and golden fixtures

Written at the Phase 0 gate, 2026-12-08. The run prompt asked for Phase 1 to be built in the same run (D-017), on
branch `phase-1` cut from `kickoff`, with one draft pull request against `kickoff`. Nothing in this phase touches
Prisma, a route, the database or the UI. No dependency is added: the engines use `zod`, which the template already has,
and nothing else; the CSV parser and the date arithmetic are written here.

## Start conditions

1. Phase 0 is on `kickoff` and its CI has run.
2. `docs/stackline/DECISIONS.md` has been read; a decision there beats this plan.
3. If a default behind a worked example was changed (PRD section 17), the example was re-derived by hand in the PRD
   **before** any fixture is written.

## Order of work

Fixtures first, then the failing test, then the code. One commit per step where practical, naming its files.

| Step | What | Files |
|---|---|---|
| 1.1 | Scripts in `package.json`: `test:stack`, `stack:lint`, `stack:eval`, `fixtures:check` | `package.json`, `scripts/stack/{lint,eval,fixtures-check}.ts` |
| 1.2 | Illustrative configuration, exactly as the PRD states it | `config/stack/{taxonomy,calendar,renewal,shelfware,assist-keywords}.json`, `config/stack/README.md` |
| 1.3 | **Golden fixtures, committed before any engine code.** One JSON file per family, each case carrying its PRD id, inputs and the expected values the PRD prints; the shared reference inventory; a manifest with each file's SHA-256; the fake model's fixture responses | `fixtures/golden/{reference,renewal,shelfware,overlap,orphans,calendar,scenario,decisions,import,assist}.json`, `fixtures/golden/MANIFEST.json`, `fixtures/assist/fake-model.json`, `fixtures/README.md` |
| 1.4 | `idiv`, canonical JSON | `src/lib/stack/num.ts`, `canonical.ts` |
| 1.5 | Civil dates: parse and format `YYYY-MM-DD`, days-from-civil and back, weekday, all integers | `dates.ts` |
| 1.6 | Business calendar: validate, `isBusinessDay`, `previousBusinessDayOnOrBefore`, `businessDaysAfter`, `nthBusinessDayBefore` | `calendar.ts` |
| 1.7 | Config schemas and validation (taxonomy, renewal, shelfware, keywords); tool and integration validation | `config.ts`, `inventory.ts` |
| 1.8 | Renewal: deadline and status (RN-01 to RN-12) | `renewal.ts` |
| 1.9 | Shelfware (SW-01 to SW-10), overlap (OV-01, OV-02), orphans (OR-01 to OR-04) | `shelfware.ts`, `overlap.ts`, `orphans.ts` |
| 1.10 | Renewal calendar (CAL-01) and consolidation scenario (CS-01 to CS-06) | `renewal-calendar.ts`, `scenario.ts` |
| 1.11 | Decision trail (DC-01 to DC-06) | `decisions.ts` |
| 1.12 | Money, CSV parsing and the import preview (IM-01 to IM-11) | `money.ts`, `csv.ts`, `importer.ts` |
| 1.13 | Assist: `ModelPort`, `FakeModel`, categorise, renewal brief (AI-01 to AI-04) | `assist.ts` |
| 1.14 | `stack:eval` runs every golden case | `scripts/stack/eval.ts`, `src/lib/stack/golden.ts` |
| 1.15 | Oracle: business-day arithmetic in Python stdlib with `datetime`; a seeded generator; committed answers; a vitest that compares | `tools/oracle.py`, `fixtures/generated/{cases,expected}.json`, `tests/stack/oracle.test.ts` |
| 1.16 | Unit, determinism and shuffle tests | `tests/stack/*.test.ts` |
| 1.17 | CI: Phase 1 commands as extra steps in the existing `ci` job (nothing removed or reordered) | `.github/workflows/ci.yml` |
| 1.18 | `PHASE-2-PLAN.md`, `NEXT.md`, `DECISIONS.md`; stop | docs |

## Engine surface (all under `src/lib/stack/`; dates are `YYYY-MM-DD` strings at the edge)

| Function | Returns |
|---|---|
| `noticeDeadline(contract, calendar)` | `YYYY-MM-DD` |
| `renewalStatus(tool, decisions, cfg, now)` | `{ toolId, renewalDate, deadline, businessDaysLeft, status }` |
| `shelfware(tool, rules)` | `{ toolId, status, skip, reasons, unassignedBps, inactiveBps, unusedSeats, idleCostCents }` (`skip` and the numbers are null where they do not apply) |
| `overlap(tools, taxonomy)` | `{ findings: [{ capability, toolIds, costCents }], distinctToolIds, distinctCostCents }` |
| `orphans(tools, people)` | `[{ toolId, code }]` |
| `renewalCalendar(inventory, decisions, cfg, now)` | `{ horizonEnd, entries, months: [{ month, totalCents, toolIds }], totalCents }` |
| `scenario(inventory, removeIds, cfg, now)` | `{ errors: [{ toolId, code }] }` or `{ result: { annualRunRateCents, avoidableCents, lockedInCents, broken, retiredWith, capabilityGaps, overlapsAfter } }` |
| `recordDecision(trail, attempt, actor, tools, now)` | `{ code, entry }` (`entry` null unless `ACCEPTED`); `currentDecision(trail, toolId, renewalDate)` |
| `previewImport(text, taxonomy, people)` | `{ fileErrors, fileWarnings, rows: [{ line, status, tool, errors, warnings }], summary }` |
| `categorise(description, model, taxonomy, keywords)` | `{ capability, source }` |
| `renewalBrief(inventory, decisions, toolId, cfg, model, now)` | `{ text, source }` |

## How the fixtures are made

- Each golden case is transcribed from the PRD by hand: the inputs as the PRD states them, the expected values as the
  PRD prints them in bold. A field the PRD does not state is not asserted; the golden test compares only the keys a
  case lists.
- The transcription is committed in step 1.3, before `src/lib/stack/` exists, so no expected value can be shaped by
  what the code produces. The manifest's hashes make a later edit visible; `fixtures:check` fails on one.
- If the engine and a golden case disagree: stop. Write both derivations in `NEXT.md`. The PRD's hand derivation is
  presumed right until Shane says otherwise; if the PRD is wrong, the fix is a PRD edit plus a `DECISIONS.md` row plus
  regenerated manifest hashes, in one commit that says so.

## The oracle

- `tools/oracle.py` answers two questions for a calendar: the notice deadline for a renewal date, notice days and
  basis; and the business days left from `now`. It walks one day at a time with Python's `datetime`, so it shares no
  date arithmetic with the TypeScript engine.
- `python3 -I tools/oracle.py --generate --seed 20261208 --count 1000` writes the generated cases and answers: renewal
  dates across 2027 and 2028, notice 1 to 120 days on either basis, `now` from 200 days before to 10 days after the
  renewal. The seed and the count are fixed and printed.
- The answers are committed. The vitest compares; it does not need Python. CI runs `--check`, which runs the
  oracle's self-tests and regenerates the answers to prove the committed file is what the oracle prints.
- Agreement between two implementations by one author from one PRD is reported as a count, never as proof.

## `stack:lint`

Fails on any of these under `src/lib/stack/`: an import that is not relative-within-the-directory or `zod`; `Date`,
`Math.random`, `process.env`, `fetch`, `parseFloat`, `toFixed`, `Number.EPSILON`, `require`, a dynamic import; a `/`
division outside the one `idiv` helper in `num.ts`; the strings `prisma`, `@/core`, `@/modules`, `@/app`,
`anthropic`, `openai`. It walks the TypeScript syntax tree, so comments and strings cannot trip it (the same approach
intake-sla's `desk:lint` takes).

## Tests

- Golden: one vitest reads every fixture file and asserts each stated field.
- Known answers for civil dates: 1970-01-01 is a Thursday; 2027-01-01 is a Friday; 2028-01-01 a Saturday; 2028-02-29
  exists and 2027-02-29 does not; the day after 2027-12-31 is 2028-01-01.
- Calendar and config validation: each refusal code reached at least once.
- Import: quoted commas and quotes, a quoted newline, CRLF line ends, a row of only commas, `BAD_ROW_SHAPE`, an
  unterminated quote, duplicate and unknown columns, money edge cases.
- Properties (seeded, counts printed): `businessDaysAfter(a, b) + businessDaysAfter(b, c) = businessDaysAfter(a, c)`;
  `nthBusinessDayBefore` returns a business day with exactly `n − 1` business days strictly between it and the renewal.
- Determinism: canonical output byte-identical across two runs and with configuration keys reordered.

## Exit criteria

As `IMPLEMENTATION_PLAN.md` Phase 1. Then stop.

## What may not run in a cloud session

`npm ci` ends with exit 1 because its `postinstall` (`prisma generate`) cannot download the engine (D-011). The Phase 1
engine tests import nothing from Prisma, so `npm run test:stack`, `stack:eval`, `stack:lint`, `fixtures:check` and
the oracle are expected to run locally. Typecheck of the whole tree, the template's tests and the build need the
generated client: record the error and let CI decide.

## Decisions for Shane (Phase 1)

Defaults are in force; accepting them needs no reply.

1. **Oracle language.** (a) Python stdlib in `tools/`, as intake-sla does; a different language and date library make
   the second reading more independent. (b) TypeScript only. **Default: (a).**
2. **Fixture form.** (a) JSON files under `fixtures/golden/` with a hashed manifest. (b) A fenced block in the PRD,
   extracted and hashed. **Default: (a).**
3. **How many generated cases.** (a) A fixed 1,000, chosen so the vitest stays quick; the number is a choice, not a
   coverage claim. (b) Another number. **Default: (a).**
4. **CI for Phase 1.** (a) Extra steps in the existing `ci` job, so the check-run names the merge loop knows do not
   change. (b) A separate job. **Default: (a).**
