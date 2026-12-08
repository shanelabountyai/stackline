// fixtures:check — each golden file's SHA-256 must equal the one in fixtures/golden/MANIFEST.json (CLAUDE.md non-negotiable 9).
// `--write` regenerates the manifest; only a commit that also edits the PRD and adds a DECISIONS.md row may do that.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'fixtures/golden';
const files = readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'MANIFEST.json').sort();
const hashes: Record<string, string> = {};
for (const f of files) hashes[f] = createHash('sha256').update(readFileSync(join(DIR, f))).digest('hex');

if (process.argv.includes('--write')) {
  writeFileSync(join(DIR, 'MANIFEST.json'), `${JSON.stringify({ sha256: hashes }, null, 2)}\n`);
  console.log(`fixtures:check: wrote MANIFEST.json for ${files.length} files`);
  process.exit(0);
}
const manifest = JSON.parse(readFileSync(join(DIR, 'MANIFEST.json'), 'utf8')) as { sha256: Record<string, string> };
const problems: string[] = [];
for (const f of files) if (manifest.sha256[f] !== hashes[f]) problems.push(`${f}: hash differs from MANIFEST.json`);
for (const f of Object.keys(manifest.sha256)) if (!(f in hashes)) problems.push(`${f}: in MANIFEST.json but missing`);
for (const p of problems) console.log(p);
console.log(`fixtures:check: ${files.length} files, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
