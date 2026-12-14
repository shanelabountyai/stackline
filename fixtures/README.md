# fixtures

- `golden/` — the PRD's worked examples, transcribed by hand from `docs/stackline/PRD.md` (the `prd` key names the
  section) and committed **before** any engine code existed. Each case asserts only the values the PRD prints.
  `MANIFEST.json` holds each file's SHA-256; `npm run fixtures:check` fails if a file changes without it. An expected
  value is never edited to make a test pass (CLAUDE.md, non-negotiable 9).
- `assist/fake-model.json` — the fixture responses `FakeModel` returns (PRD 13). They are not model output.
- `generated/` — seeded cases and the Python oracle's answers (`tools/oracle.py`), compared by `tests/stack/oracle.test.ts`.

Every person, vendor, product and price here is invented; addresses are on `example.com`.
