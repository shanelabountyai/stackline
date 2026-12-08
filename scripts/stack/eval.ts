// stack:eval — every golden case, one line each, then totals; exits non-zero on any difference.
import { runGolden } from './cases';

const results = runGolden();
for (const r of results) {
  console.log(`${r.pass ? 'ok  ' : 'DIFF'} ${r.id.padEnd(7)} ${r.family}`);
  for (const d of r.diffs) console.log(`       ${d}`);
}
const differ = results.filter((r) => !r.pass).length;
console.log(`stack:eval: ${results.length} cases, ${results.length - differ} match, ${differ} differ`);
process.exit(differ ? 1 : 0);
