# NEXT

## ▶ 2026-12-08 (scheduled run, nobody watching): PRD, kickoff kit, Phase 0 clone and Phase 1 plan on branch `kickoff`. Draft PR #1, not merged. **Not deployed.**

The full hand-off for this run, including Phase 1 (built on `phase-1`, draft PR #2 against `kickoff`), is the top
section of `NEXT.md` on the `phase-1` branch. This section covers `kickoff` only.

Reading taken: the stored run prompt, as written. Judgment calls: D-001 to D-036 in `docs/stackline/DECISIONS.md`.

### On this branch

- **PRD** (`docs/stackline/PRD.md`): personas, the tool and contract model, the taxonomy as data, renewal risk with
  notice deadlines on business days, shelfware, overlap, orphans, the renewal calendar, the consolidation scenario
  math, decisions and the audit trail, the CSV import contract, roles mapped to the template, the fake assist,
  acceptance criteria, non-goals, "Not verified" and 13 Decisions for Shane. **56 worked examples** with
  hand-derived expected values.
- **Kickoff kit:** `CLAUDE.md`, this file, `docs/stackline/DECISIONS.md`, `IMPLEMENTATION_PLAN.md` (phases 0 to 4 with
  exit criteria), `README.md` with a scope-honesty block.
- **Phase 0:** the saas-foundation v1.7.0 tree (314 files, tree hash identical to the tag's), `npm run new-project --
  stackline 9400`, `billing` removed by the template's recipe. CI is the template's workflow as `new-project` rewrote it.
- **Phase 1 plan** (`docs/stackline/PHASE-1-PLAN.md`) with 4 Decisions for Shane of its own.

### CI on PR #1

| Head | `ci (off)` | `modules-removed` |
|---|---|---|
| `227dcc7` (Phase 0 only) | success | success |
