# stackline Phase 2 plan: schema and persistence

Not started. Written at the Phase 1 gate on 2026-12-08. Phase 2 begins in its own session after Shane has reviewed the
PRD, the Phase 1 pull request and this plan (or left the defaults standing). Branch `phase-2` from `phase-1`; one draft
pull request against `phase-1`. **It touches Prisma migrations, so Shane merges it (D-009).**

## Start conditions

1. Phase 1's exit criteria pass in CI (PR #2).
2. `docs/stackline/DECISIONS.md` read for rows added since; a decision there beats this plan.
3. The two questions D-019 left for Phase 2 are answered (Decisions 1 and 2 below), or their defaults stand.
4. `npm run foundation:status` run; if the template has a `security:` release after v1.7.0, port it first.

## Order of work

| Step | What | Files |
|---|---|---|
| 2.1 | Schema: `Person` (`orgId`, name, email, active, optional link to a `User` by email), `Tool`, `ToolCapability` (tool, capability id), `Contract` (one current row per tool: renewal date as a `@db.Date`, notice days and basis, auto-renew, `annualCostCents Int`), `Integration`, `Decision` (append-only), `ImportBatch` (file SHA-256, row count, actor, committed at), `StackConfigVersion` (kind, version, JSON body, SHA-256, created at). Every table org-owned with `orgId`. **No status, deadline, days-left, finding or savings column.** Back-relations in `core.prisma` on lines ending `// app` | `prisma/schema/stack.prisma`, `prisma/schema/core.prisma` (`// app` lines only) |
| 2.2 | Migration, plus hand-written SQL: a trigger refusing UPDATE and DELETE on `Decision`, as the template does for `AuditEvent` | `prisma/migrations/<ts>_stack_init/` |
| 2.3 | RLS policies (`npm run rls:policies`), export hooks, harness rows for every `ref('<model>')` | `prisma/migrations/<ts>_stack_rls/`, `src/app/export-hooks.ts`, `tests/fixtures/app.ts` |
| 2.4 | Store: load an org's inventory, people, integrations, decisions and current config versions into the Phase 1 types; "now" from `src/core/clock.ts` turned into the org's civil date at the edge; every read through `withOrg` | `src/app/stack/store.ts` |
| 2.5 | Server actions by `orgAction`: `previewImport` (returns the preview; writes nothing), `commitImport` (re-runs the preview on the same bytes, refuses unless `commitAllowed`, writes tools in one transaction with an `ImportBatch` and an audit event), `recordDecision` (the Phase 1 engine decides; the store appends; an audit event for every attempt, accepted or refused), `editTool`, `saveConfigVersion` (validated by the Phase 1 compilers) | `src/app/o/[org]/stack/actions.ts` |
| 2.6 | Structure tests: scan `stack.prisma` for forbidden derived columns; every org-owned model has `orgId`, an RLS policy, an export entry and a harness row | `tests/stack/structure.test.ts` |
| 2.7 | Integration tests: the reference inventory stored and read back reproduces OV, OR, CAL and CS exactly; the IM file previews as IM-10 and writes nothing; a corrected file commits; `Decision` UPDATE and DELETE raise; a member who does not own the tool gets `NOT_ALLOWED`; another org's tool id is `notFound()`, identical to a missing id | `tests/integration/stack-*.test.ts` |
| 2.8 | `PHASE-3-PLAN.md`, `NEXT.md`, `DECISIONS.md`; stop | docs |

## Exit criteria

As `IMPLEMENTATION_PLAN.md` Phase 2. The Phase 1 gate (`stack:eval`, `stack:lint`, `fixtures:check`, the oracle)
stays green and unchanged.

## Risks

- **Dates at the edge.** Storing the renewal date as `@db.Date` avoids time zones in the column, but "now" is an
  instant; the org's civil date needs a zone. Mitigation: Decision 3 below; one function converts, tested at midnight
  on both sides.
- **Config versions and history.** Reading old decisions under a new taxonomy or calendar can change what the trail's
  context looks like. Decisions store facts (kind, reason, renewal date), not statuses, so nothing stored changes.
- **The template's harness** must discover the new actions; every id field in their schemas is `ref('<model>')`.

## Decisions for Shane (Phase 2)

Defaults are in force; accepting them needs no reply.

1. **Import against stored tools.** (a) A row whose (vendor, product) matches a stored active tool is
   `DUPLICATE_TOOL` with the stored tool's id, and the commit is refused, as for an in-file duplicate. (b) It updates
   that tool. **Default: (a)**; updating by import is a later feature.
2. **Tool id on commit.** (a) A slug of vendor and product (`mailorra-campaigns`), with `-2`, `-3` on a clash.
   (b) A uuid. **Default: (a)** for readable URLs, with a uuid primary key behind it as the template's conventions
   require.
3. **The org's civil date.** (a) One IANA zone per org in a clone-owned settings row, used only to turn the clock's
   instant into a date. (b) UTC for everyone. **Default: (a)**, falling back to UTC until set.
4. **Linking a tool owner to a sign-in.** (a) A `Person` is linked to a `User` when their emails match, case folded.
   (b) An explicit link set by an admin. **Default: (a).**
